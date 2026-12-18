import { strict as assert } from 'assert';
import { describe, test } from './harness.js';
import { envoyerArticle } from '../js/core/envoi.js';
import { ERREURS, REFUS_INTRO, AVERTISSEMENT_PARTAGE_NON_VERIFIE } from '../js/core/messages.js';
import { PARTAGE_EDITEUR, PARTAGE_COMMENTATEUR, PARTAGE_LECTEUR, PARTAGE_PRIVE, PARTAGE_INCONNU } from '../js/core/googleDocs.js';

const MAINTENANT = new Date('2026-12-15T10:00:00Z');
const LIEN = 'https://docs.google.com/document/d/abc123/edit';

function saisieValide(surcharge = {}) {
  return { nom: 'Mon article', auteur: 'Marie Dupont', lien: LIEN, journal: 'non', description: '', date: '', colonne: '', ...surcharge };
}

// Faux tableau Trello : enregistre les cartes créées.
function fauxTableau({ colonnes, cartes = [], etiquettes = [], panneLecture = false, panneCreation = false } = {}) {
  const creees = [];
  const etiquettesCreees = [];
  const appels = [];
  return {
    creees,
    etiquettesCreees,
    appels,
    listerEtiquettes: async () => {
      appels.push('listerEtiquettes');
      if (panneLecture) throw new Error('réseau');
      return [...etiquettes, ...etiquettesCreees];
    },
    creerEtiquette: async (etiquette) => {
      if (panneCreation) throw new Error('500');
      const e = { id: `e${etiquettesCreees.length + 1}`, ...etiquette };
      etiquettesCreees.push(e);
      return e;
    },
    listerColonnes: async () => {
      if (panneLecture) throw new Error('réseau');
      return colonnes || [
        { id: 'l1', name: 'Idées' },
        { id: 'l2', name: 'En écriture' },
      ];
    },
    listerCartesOuvertes: async () => {
      if (panneLecture) throw new Error('réseau');
      return cartes;
    },
    creerCarte: async (carte) => {
      if (panneCreation) throw new Error('500');
      creees.push(carte);
      return { id: 'c1', ...carte };
    },
  };
}

describe('Envoi', () => {
  test('un envoi valide crée exactement une carte complète, en un seul appel', async () => {
    const api = fauxTableau();
    const r = await envoyerArticle(
      saisieValide({ nom: '  Mon article ', description: 'Un résumé.', date: '2026-12-20' }),
      api,
      MAINTENANT,
    );
    assert.equal(r.ok, true);
    assert.equal(r.message, 'Article envoyé sur le Trello, dans la colonne En écriture.');
    assert.equal(api.creees.length, 1);
    const carte = api.creees[0];
    assert.equal(carte.name, 'Mon article');
    assert.equal(carte.idList, 'l2');
    assert.equal(carte.pos, 'bottom');
    assert.equal(carte.due, '2026-12-20T17:00:00.000Z');
    assert.ok(carte.desc.startsWith('**Auteur :** Marie Dupont\n'));
    assert.ok(carte.desc.includes(')\n\nUn résumé.'));
    assert.ok(carte.desc.endsWith('\n\nUn résumé.'));
  });

  test("pas d'échéance quand la date est vide", async () => {
    const api = fauxTableau();
    await envoyerArticle(saisieValide(), api, MAINTENANT);
    assert.equal(api.creees[0].due, null);
  });

  test('la confirmation nomme la colonne choisie', async () => {
    const api = fauxTableau();
    const r = await envoyerArticle(saisieValide({ colonne: 'l1' }), api, MAINTENANT);
    assert.equal(r.message, 'Article envoyé sur le Trello, dans la colonne Idées.');
    assert.equal(api.creees[0].idList, 'l1');
  });

  test("un envoi invalide ne crée aucune carte et liste tous les problèmes", async () => {
    const api = fauxTableau({ cartes: [{ name: 'mon article' }] });
    const r = await envoyerArticle(saisieValide({ auteur: '', lien: 'https://docs.google.com/document/d/x/pub' }), api, MAINTENANT);
    assert.equal(r.ok, false);
    assert.equal(api.creees.length, 0);
    assert.equal(
      r.message,
      [REFUS_INTRO, ERREURS.NOM_DEJA_UTILISE, ERREURS.AUTEUR_VIDE, ERREURS.LIEN_LECTURE_SEULE].join('\n'),
    );
    assert.deepEqual(r.champsEnErreur, ['nom', 'auteur', 'lien']);
  });

  test('colonne supprimée entre ouverture et envoi', async () => {
    const api = fauxTableau();
    const r = await envoyerArticle(saisieValide({ colonne: 'l-supprimee' }), api, MAINTENANT);
    assert.equal(r.ok, false);
    assert.equal(r.message, [REFUS_INTRO, ERREURS.COLONNE_INTROUVABLE].join('\n'));
    assert.deepEqual(r.champsEnErreur, ['colonne']);
    assert.equal(api.creees.length, 0);
  });

  test('Trello ne répond pas à la lecture : aucune carte, erreurs de saisie quand même signalées', async () => {
    const api = fauxTableau({ panneLecture: true });
    const r = await envoyerArticle(saisieValide({ auteur: '' }), api, MAINTENANT);
    assert.equal(r.ok, false);
    assert.equal(api.creees.length, 0);
    assert.equal(r.message, [REFUS_INTRO, ERREURS.AUTEUR_VIDE, ERREURS.TRELLO_INDISPONIBLE].join('\n'));
    assert.deepEqual(r.champsEnErreur, ['auteur']);
  });

  test('Trello ne répond pas à la création', async () => {
    const api = fauxTableau({ panneCreation: true });
    const r = await envoyerArticle(saisieValide(), api, MAINTENANT);
    assert.equal(r.ok, false);
    assert.equal(r.message, [REFUS_INTRO, ERREURS.TRELLO_INDISPONIBLE].join('\n'));
    assert.deepEqual(r.champsEnErreur, []);
  });

  test('deux envois du même article : le second est refusé comme doublon', async () => {
    const api = fauxTableau();
    api.listerCartesOuvertes = async () => api.creees;
    assert.equal((await envoyerArticle(saisieValide(), api, MAINTENANT)).ok, true);
    const r = await envoyerArticle(saisieValide({ nom: 'MON ARTICLE' }), api, MAINTENANT);
    assert.equal(r.ok, false);
    assert.equal(r.message, [REFUS_INTRO, ERREURS.NOM_DEJA_UTILISE].join('\n'));
    assert.equal(api.creees.length, 1);
  });

  describe('Article pour le journal', () => {
    test("Non : aucune étiquette, et les étiquettes ne sont pas lues", async () => {
      const api = fauxTableau();
      const r = await envoyerArticle(saisieValide({ journal: 'non' }), api, MAINTENANT);
      assert.equal(r.message, 'Article envoyé sur le Trello, dans la colonne En écriture.');
      assert.ok(!('idLabels' in api.creees[0]));
      assert.deepEqual(api.appels, []);
    });

    test("Oui : la carte reçoit l'étiquette Journal existante, dans le même appel", async () => {
      const api = fauxTableau({ etiquettes: [{ id: 'e-autre', name: 'Urgent' }, { id: 'e-journal', name: ' journal ' }] });
      const r = await envoyerArticle(saisieValide({ journal: 'oui' }), api, MAINTENANT);
      assert.equal(r.message, "Article envoyé sur le Trello, dans la colonne En écriture, avec l'étiquette Journal.");
      assert.equal(api.creees.length, 1);
      assert.deepEqual(api.creees[0].idLabels, ['e-journal']);
      assert.equal(api.etiquettesCreees.length, 0);
    });

    test("Oui sans étiquette Journal sur le tableau : elle est créée une seule fois", async () => {
      const api = fauxTableau();
      api.listerCartesOuvertes = async () => api.creees;
      await envoyerArticle(saisieValide({ journal: 'oui' }), api, MAINTENANT);
      await envoyerArticle(saisieValide({ nom: 'Deuxième', journal: 'oui' }), api, MAINTENANT);
      assert.deepEqual(api.etiquettesCreees, [{ id: 'e1', name: 'Journal', color: 'red' }]);
      assert.deepEqual(api.creees.map((c) => c.idLabels), [['e1'], ['e1']]);
    });

    test('laissé vide : refus sur le champ, aucune carte', async () => {
      const api = fauxTableau();
      const r = await envoyerArticle(saisieValide({ journal: '' }), api, MAINTENANT);
      assert.equal(r.message, [REFUS_INTRO, ERREURS.JOURNAL_VIDE].join('\n'));
      assert.deepEqual(r.champsEnErreur, ['journal']);
      assert.equal(api.creees.length, 0);
    });

    test("Oui, mais une autre erreur : ni carte ni étiquette créée", async () => {
      const api = fauxTableau();
      const r = await envoyerArticle(saisieValide({ journal: 'oui', auteur: '' }), api, MAINTENANT);
      assert.equal(r.ok, false);
      assert.equal(api.creees.length, 0);
      assert.equal(api.etiquettesCreees.length, 0);
    });

    test("Trello ne répond pas à la création de l'étiquette : aucune carte", async () => {
      const api = fauxTableau({ panneCreation: true });
      const r = await envoyerArticle(saisieValide({ journal: 'oui' }), api, MAINTENANT);
      assert.equal(r.message, [REFUS_INTRO, ERREURS.TRELLO_INDISPONIBLE].join('\n'));
      assert.equal(api.creees.length, 0);
    });
  });

  describe('Partage du document', () => {
    const partage = (valeur) => {
      const appels = [];
      const f = async (url) => {
        appels.push(url);
        return valeur;
      };
      f.appels = appels;
      return f;
    };

    for (const valeur of [PARTAGE_EDITEUR, PARTAGE_COMMENTATEUR]) {
      test(`partage « ${valeur} » : carte créée, sans avertissement`, async () => {
        const api = fauxTableau();
        const verifier = partage(valeur);
        const r = await envoyerArticle(saisieValide(), api, MAINTENANT, verifier);
        assert.equal(r.ok, true);
        assert.equal(r.message, 'Article envoyé sur le Trello, dans la colonne En écriture.');
        assert.deepEqual(verifier.appels, [LIEN]);
      });
    }

    for (const valeur of [PARTAGE_LECTEUR, PARTAGE_PRIVE]) {
      test(`partage « ${valeur} » : refus sur le champ lien, aucune carte`, async () => {
        const api = fauxTableau();
        const r = await envoyerArticle(saisieValide(), api, MAINTENANT, partage(valeur));
        assert.equal(r.ok, false);
        assert.equal(r.message, [REFUS_INTRO, ERREURS.LIEN_PARTAGE_INSUFFISANT].join('\n'));
        assert.deepEqual(r.champsEnErreur, ['lien']);
        assert.equal(api.creees.length, 0);
      });
    }

    test("partage inconnu : carte créée, avec un avertissement", async () => {
      const api = fauxTableau();
      const r = await envoyerArticle(saisieValide(), api, MAINTENANT, partage(PARTAGE_INCONNU));
      assert.equal(r.ok, true);
      assert.equal(
        r.message,
        ['Article envoyé sur le Trello, dans la colonne En écriture.', AVERTISSEMENT_PARTAGE_NON_VERIFIE].join('\n'),
      );
      assert.equal(api.creees.length, 1);
    });

    test('un vérificateur qui lève une exception ne bloque pas', async () => {
      const api = fauxTableau();
      const r = await envoyerArticle(saisieValide(), api, MAINTENANT, async () => {
        throw new Error('bug');
      });
      assert.equal(r.ok, true);
    });

    test("lien mal formé : pas d'appel à Google", async () => {
      const verifier = partage(PARTAGE_EDITEUR);
      const r = await envoyerArticle(saisieValide({ lien: 'https://example.com' }), fauxTableau(), MAINTENANT, verifier);
      assert.equal(r.message, [REFUS_INTRO, ERREURS.LIEN_PAS_GOOGLE_DOCS].join('\n'));
      assert.equal(verifier.appels.length, 0);
    });

    test("toutes les erreurs en une fois, dans l'ordre des champs", async () => {
      const r = await envoyerArticle(
        saisieValide({ auteur: '', date: '2020-01-01' }),
        fauxTableau(),
        MAINTENANT,
        partage(PARTAGE_PRIVE),
      );
      assert.equal(
        r.message,
        [REFUS_INTRO, ERREURS.AUTEUR_VIDE, ERREURS.LIEN_PARTAGE_INSUFFISANT, ERREURS.DATE_PASSEE].join('\n'),
      );
      assert.deepEqual(r.champsEnErreur, ['auteur', 'lien', 'date']);
    });

    test('Trello en panne : le problème de partage est signalé aussi', async () => {
      const r = await envoyerArticle(saisieValide(), fauxTableau({ panneLecture: true }), MAINTENANT, partage(PARTAGE_PRIVE));
      assert.equal(r.message, [REFUS_INTRO, ERREURS.LIEN_PARTAGE_INSUFFISANT, ERREURS.TRELLO_INDISPONIBLE].join('\n'));
    });
  });
});
