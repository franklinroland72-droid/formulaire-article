// Contrat entre form.html et js/form.js : les éléments que la page lit doivent exister.
// La page elle-même se vérifie à la main (voir README.md) ; ces tests lisent le HTML.
import { strict as assert } from 'assert';
import { readFileSync } from 'fs';
import { describe, test } from './harness.js';

const html = readFileSync(new URL('../form.html', import.meta.url), 'utf8');

const radios = [...html.matchAll(/<input[^>]*type="radio"[^>]*>/g)].map((m) => m[0]);
const attribut = (balise, nom) => (balise.match(new RegExp(`\\b${nom}="([^"]*)"`)) || [])[1];

describe('Page du formulaire', () => {
  test('chaque champ a sa zone data-champ, dans l\'ordre des messages d\'erreur', () => {
    const ordre = [...html.matchAll(/data-champ="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(ordre, ['nom', 'auteur', 'lien', 'journal', 'description', 'date', 'colonne']);
  });

  test('les champs lus par identifiant existent', () => {
    for (const id of ['nom', 'auteur', 'lien', 'description', 'date', 'colonne', 'champ-journal', 'journal-oui']) {
      assert.ok(html.includes(`id="${id}"`), `id="${id}" manquant`);
    }
  });

  describe('« Article pour le journal ? »', () => {
    test('deux boutons radio, Oui puis Non, de même nom', () => {
      assert.equal(radios.length, 2);
      assert.deepEqual(radios.map((r) => attribut(r, 'name')), ['journal', 'journal']);
      assert.deepEqual(radios.map((r) => attribut(r, 'value')), ['oui', 'non']);
      assert.deepEqual(radios.map((r) => attribut(r, 'id')), ['journal-oui', 'journal-non']);
    });

    test('aucun des deux coché par défaut', () => {
      assert.ok(radios.every((r) => !/\bchecked\b/.test(r)));
    });

    test('marqué obligatoire', () => {
      const groupe = html.match(/<fieldset[^>]*id="champ-journal"[^>]*>[\s\S]*?<\/fieldset>/)[0];
      assert.ok(groupe.includes('aria-required="true"'));
      assert.ok(groupe.includes('class="obligatoire"'));
    });

    test("aucun autre élément ne s'appelle « journal »", () => {
      // Un id="journal" entrerait en conflit avec les boutons radio dans formulaire.elements.
      assert.ok(!html.includes('id="journal"'));
    });
  });
});
