// Numéro de version des fichiers servis à Trello.
// Trello et GitHub Pages gardent en cache les pages, scripts et feuilles de style : en ajoutant
// « ?v=<version> » à chaque adresse, une nouvelle version force le téléchargement des fichiers à jour.
//
// Usage : npm run nouvelle-version          (1.0.3 → 1.0.4)
//         npm run nouvelle-version 2.0.0    (numéro choisi)
// Sans changer le numéro, `node outils/nouvelleVersion.js --appliquer` remet les « ?v= » à jour.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'fs';
import { join, relative, resolve } from 'path';
import { fileURLToPath } from 'url';

export const RACINE = resolve(fileURLToPath(new URL('..', import.meta.url)));

// Pages HTML servies par le Power-Up, puis tous les scripts de js/.
function fichiersServis() {
  const js = [];
  const parcourir = (dossier) => {
    for (const nom of readdirSync(dossier)) {
      const chemin = join(dossier, nom);
      if (statSync(chemin).isDirectory()) parcourir(chemin);
      else if (nom.endsWith('.js')) js.push(chemin);
    }
  };
  parcourir(join(RACINE, 'js'));
  const html = readdirSync(RACINE).filter((n) => n.endsWith('.html')).map((n) => join(RACINE, n));
  return [...html, ...js.sort()];
}

// Adresses locales (« ./… » ou « ../… ») d'un script, d'une feuille de style ou d'un module.
// Groupes : 1 ce qui précède, 2 l'adresse, 3 l'éventuel « ?v=… », 4 le guillemet fermant.
const MOTIFS = [
  /((?:src|href)=")(\.\.?\/[^"?#]+\.(?:js|css))(\?v=[^"#]*)?(")/g,
  /(\b(?:from|import)\s+')(\.\.?\/[^'?#]+\.js)(\?v=[^'#]*)?(')/g,
];

export function versionner(texte, version) {
  return MOTIFS.reduce((t, motif) => t.replace(motif, (_, avant, chemin, _v, apres) => `${avant}${chemin}?v=${version}${apres}`), texte);
}

// Adresses locales sans le bon « ?v= », pour les tests : [{ fichier, adresse }].
export function adressesSansVersion(version) {
  const manquantes = [];
  for (const fichier of fichiersServis()) {
    const texte = readFileSync(fichier, 'utf8');
    for (const motif of MOTIFS) {
      for (const m of texte.matchAll(motif)) {
        if (m[3] !== `?v=${version}`) manquantes.push({ fichier: relative(RACINE, fichier), adresse: m[2] + (m[3] || '') });
      }
    }
  }
  return manquantes;
}

export function lireVersion() {
  return JSON.parse(readFileSync(join(RACINE, 'package.json'), 'utf8')).version;
}

function suivante(version) {
  const [majeur, mineur, correctif] = version.split('.').map(Number);
  return `${majeur}.${mineur}.${correctif + 1}`;
}

function appliquer(version) {
  let modifies = 0;
  for (const fichier of fichiersServis()) {
    const avant = readFileSync(fichier, 'utf8');
    const apres = versionner(avant, version);
    if (apres !== avant) {
      writeFileSync(fichier, apres);
      modifies++;
    }
  }
  return modifies;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argument = process.argv[2];
  const actuelle = lireVersion();
  let version = actuelle;
  if (argument !== '--appliquer') {
    version = argument || suivante(actuelle);
    if (!/^\d+\.\d+\.\d+$/.test(version)) {
      console.error(`Numéro de version invalide : « ${version} » (attendu : 1.2.3).`);
      process.exit(1);
    }
    const chemin = join(RACINE, 'package.json');
    const paquet = readFileSync(chemin, 'utf8');
    writeFileSync(chemin, paquet.replace(/("version":\s*")[^"]*(")/, `$1${version}$2`));
  }
  const modifies = appliquer(version);
  console.log(`Version ${version} (${modifies} fichier(s) mis à jour). Publiez sur GitHub : Trello chargera les nouveaux fichiers.`);
}
