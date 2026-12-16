// Mini-lanceur de tests sans dépendance (Node 14 n'a pas node:test).
const tests = [];
let groupe = '';

export function describe(nom, fn) {
  const precedent = groupe;
  groupe = precedent ? `${precedent} › ${nom}` : nom;
  fn();
  groupe = precedent;
}

export function test(nom, fn) {
  tests.push({ nom: groupe ? `${groupe} › ${nom}` : nom, fn });
}

export async function lancer() {
  let echecs = 0;
  for (const { nom, fn } of tests) {
    try {
      await fn();
      console.log(`  ✓ ${nom}`);
    } catch (e) {
      echecs += 1;
      console.log(`  ✗ ${nom}`);
      console.log(`    ${String(e && e.stack ? e.stack : e).split('\n').join('\n    ')}`);
    }
  }
  console.log(`\n${tests.length - echecs} réussi(s), ${echecs} échoué(s), ${tests.length} au total.`);
  return echecs;
}
