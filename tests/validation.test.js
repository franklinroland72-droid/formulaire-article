import { strict as assert } from 'assert';
import { describe, test } from './harness.js';
import { valider, cleNom, colonneParDefaut } from '../js/core/validation.js';
import { ERREURS } from '../js/core/messages.js';

const MAINTENANT = new Date('2026-12-15T10:00:00Z');
const COLONNES = [
  { id: 'l1', name: 'Idées' },
  { id: 'l2', name: 'En écriture' },
  { id: 'l3', name: 'En relecture' },
];
const LIEN = 'https://docs.google.com/document/d/abc123/edit';

function saisieValide(surcharge = {}) {
  return { nom: 'Mon article', auteur: 'Marie Dupont', lien: LIEN, journal: 'non', description: '', date: '', colonne: '', ...surcharge };
}

function contexte(surcharge = {}) {
  return { cartesOuvertes: [], colonnes: COLONNES, maintenant: MAINTENANT, ...surcharge };
}

function messages(resultat) {
  return resultat.erreurs.map((e) => e.message);
}

describe('Validation', () => {
  test('une saisie valide ne produit aucune erreur', () => {
    const r = valider(saisieValide(), contexte());
    assert.deepEqual(r.erreurs, []);
    assert.equal(r.colonne.id, 'l2');
    assert.equal(r.lien, LIEN);
  });

  test('retire les espaces en début et en fin de chaque champ', () => {
    const r = valider(
      saisieValide({ nom: '  Mon article  ', auteur: '\tMarie ', lien: `  ${LIEN} `, description: '  Résumé \n' }),
      contexte(),
    );
    assert.deepEqual(r.erreurs, []);
    assert.equal(r.valeurs.nom, 'Mon article');
    assert.equal(r.valeurs.auteur, 'Marie');
    assert.equal(r.valeurs.description, 'Résumé');
  });

  test('signale toutes les erreurs en une seule fois, dans l\'ordre des champs', () => {
    const r = valider(
      { nom: '   ', auteur: '', lien: '', journal: '', description: 'x'.repeat(2001), date: '2026-12-14', colonne: 'supprimée' },
      contexte(),
    );
    assert.deepEqual(messages(r), [
      ERREURS.NOM_VIDE,
      ERREURS.AUTEUR_VIDE,
      ERREURS.LIEN_VIDE,
      ERREURS.JOURNAL_VIDE,
      ERREURS.DESCRIPTION_TROP_LONGUE,
      ERREURS.DATE_PASSEE,
      ERREURS.COLONNE_INTROUVABLE,
    ]);
    assert.deepEqual(r.erreurs.map((e) => e.champ), ['nom', 'auteur', 'lien', 'journal', 'description', 'date', 'colonne']);
  });

  describe("Nom de l'article", () => {
    test('vide ou rempli d\'espaces', () => {
      assert.deepEqual(messages(valider(saisieValide({ nom: '' }), contexte())), [ERREURS.NOM_VIDE]);
      assert.deepEqual(messages(valider(saisieValide({ nom: '    ' }), contexte())), [ERREURS.NOM_VIDE]);
      assert.deepEqual(messages(valider(saisieValide({ nom: undefined }), contexte())), [ERREURS.NOM_VIDE]);
    });

    test('150 caractères acceptés, 151 refusés', () => {
      assert.deepEqual(messages(valider(saisieValide({ nom: 'a'.repeat(150) }), contexte())), []);
      assert.deepEqual(messages(valider(saisieValide({ nom: 'a'.repeat(151) }), contexte())), [ERREURS.NOM_TROP_LONG]);
    });

    test('la limite s\'applique après retrait des espaces', () => {
      assert.deepEqual(messages(valider(saisieValide({ nom: ` ${'a'.repeat(150)} ` }), contexte())), []);
    });

    test('nom déjà utilisé, sans tenir compte des majuscules ni des espaces', () => {
      const cartesOuvertes = [{ name: '  MON Article ' }];
      assert.deepEqual(messages(valider(saisieValide(), contexte({ cartesOuvertes }))), [ERREURS.NOM_DEJA_UTILISE]);
    });

    test('majuscules accentuées comparées correctement', () => {
      const cartesOuvertes = [{ name: 'ÉTÉ À PARIS' }];
      assert.deepEqual(
        messages(valider(saisieValide({ nom: 'été à paris' }), contexte({ cartesOuvertes }))),
        [ERREURS.NOM_DEJA_UTILISE],
      );
    });

    test('les cartes archivées ne comptent pas', () => {
      const cartesOuvertes = [{ name: 'Mon article', closed: true }];
      assert.deepEqual(messages(valider(saisieValide(), contexte({ cartesOuvertes }))), []);
    });

    test('un nom proche mais différent est accepté', () => {
      const cartesOuvertes = [{ name: 'Mon article 2' }, { name: 'Mon  article' }];
      assert.deepEqual(messages(valider(saisieValide(), contexte({ cartesOuvertes }))), []);
    });
  });

  describe('Auteur', () => {
    test('vide ou rempli d\'espaces', () => {
      assert.deepEqual(messages(valider(saisieValide({ auteur: '  ' }), contexte())), [ERREURS.AUTEUR_VIDE]);
    });

    test('100 caractères acceptés, 101 refusés', () => {
      assert.deepEqual(messages(valider(saisieValide({ auteur: 'a'.repeat(100) }), contexte())), []);
      assert.deepEqual(messages(valider(saisieValide({ auteur: 'a'.repeat(101) }), contexte())), [ERREURS.AUTEUR_TROP_LONG]);
    });
  });

  describe('Lien du document', () => {
    test('vide', () => {
      assert.deepEqual(messages(valider(saisieValide({ lien: ' ' }), contexte())), [ERREURS.LIEN_VIDE]);
    });

    test("pas un Google Docs", () => {
      assert.deepEqual(
        messages(valider(saisieValide({ lien: 'https://example.com/doc' }), contexte())),
        [ERREURS.LIEN_PAS_GOOGLE_DOCS],
      );
    });

    test('lien de lecture seule', () => {
      assert.deepEqual(
        messages(valider(saisieValide({ lien: 'https://docs.google.com/document/d/abc123/view' }), contexte())),
        [ERREURS.LIEN_LECTURE_SEULE],
      );
    });
  });

  describe('Article pour le journal', () => {
    test('Oui et Non acceptés', () => {
      assert.deepEqual(messages(valider(saisieValide({ journal: 'oui' }), contexte())), []);
      assert.deepEqual(messages(valider(saisieValide({ journal: 'non' }), contexte())), []);
    });

    test('laissé vide : refusé', () => {
      assert.deepEqual(messages(valider(saisieValide({ journal: '' }), contexte())), [ERREURS.JOURNAL_VIDE]);
      assert.deepEqual(messages(valider(saisieValide({ journal: undefined }), contexte())), [ERREURS.JOURNAL_VIDE]);
    });

    test('valeur inattendue : refusée', () => {
      assert.deepEqual(messages(valider(saisieValide({ journal: 'peut-être' }), contexte())), [ERREURS.JOURNAL_VIDE]);
    });
  });

  describe('Description', () => {
    test('optionnelle', () => {
      assert.deepEqual(messages(valider(saisieValide({ description: '' }), contexte())), []);
    });

    test('2 000 caractères acceptés, 2 001 refusés', () => {
      assert.deepEqual(messages(valider(saisieValide({ description: 'a'.repeat(2000) }), contexte())), []);
      assert.deepEqual(
        messages(valider(saisieValide({ description: 'a'.repeat(2001) }), contexte())),
        [ERREURS.DESCRIPTION_TROP_LONGUE],
      );
    });
  });

  describe('Date limite de relecture', () => {
    test("optionnelle", () => {
      assert.deepEqual(messages(valider(saisieValide({ date: '' }), contexte())), []);
    });

    test("aujourd'hui et plus tard acceptés", () => {
      assert.deepEqual(messages(valider(saisieValide({ date: '2026-12-15' }), contexte())), []);
      assert.deepEqual(messages(valider(saisieValide({ date: '2027-01-10' }), contexte())), []);
    });

    test('date passée refusée', () => {
      assert.deepEqual(messages(valider(saisieValide({ date: '2026-12-14' }), contexte())), [ERREURS.DATE_PASSEE]);
    });

    test("aujourd'hui s'entend à l'heure de Paris", () => {
      // 23 h 30 UTC le 15 = 0 h 30 le 16 à Paris : le 15 est déjà passé.
      const maintenant = new Date('2026-12-15T23:30:00Z');
      assert.deepEqual(
        messages(valider(saisieValide({ date: '2026-12-15' }), contexte({ maintenant }))),
        [ERREURS.DATE_PASSEE],
      );
    });

    test('date invalide refusée', () => {
      assert.deepEqual(messages(valider(saisieValide({ date: '2027-02-30' }), contexte())), [ERREURS.DATE_INVALIDE]);
      assert.deepEqual(messages(valider(saisieValide({ date: 'bientôt' }), contexte())), [ERREURS.DATE_INVALIDE]);
    });
  });

  describe('Colonne', () => {
    test('« En écriture » par défaut', () => {
      assert.equal(valider(saisieValide({ colonne: '' }), contexte()).colonne.name, 'En écriture');
    });

    test('colonne choisie', () => {
      assert.equal(valider(saisieValide({ colonne: 'l3' }), contexte()).colonne.name, 'En relecture');
    });

    test('colonne supprimée entre l\'ouverture et l\'envoi', () => {
      assert.deepEqual(messages(valider(saisieValide({ colonne: 'l9' }), contexte())), [ERREURS.COLONNE_INTROUVABLE]);
    });

    test('pas de colonne « En écriture » et aucun choix', () => {
      const colonnes = COLONNES.filter((c) => c.id !== 'l2');
      assert.deepEqual(messages(valider(saisieValide(), contexte({ colonnes }))), [ERREURS.COLONNE_INTROUVABLE]);
    });

    test('contrôle sauté si les colonnes sont inconnues', () => {
      const r = valider(saisieValide({ colonne: 'l9' }), contexte({ colonnes: null }));
      assert.deepEqual(r.erreurs, []);
      assert.equal(r.colonne, undefined);
    });
  });

  test('cleNom et colonneParDefaut', () => {
    assert.equal(cleNom('  Été '), 'été');
    assert.equal(colonneParDefaut([{ id: 'x', name: ' en ÉCRITURE ' }]).id, 'x');
    assert.equal(colonneParDefaut([{ id: 'x', name: 'Autre' }]), undefined);
  });
});
