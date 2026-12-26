// Chaîne complète (déroulé d'envoi + client API) branchée sur le faux Trello de la maquette.
import { strict as assert } from 'assert';
import { describe, test } from './harness.js';
import { creerFauxTrello } from '../maquette/fauxTrello.js';
import { creerFauxGoogle } from '../maquette/fauxGoogle.js';
import { creerVerificateurPartage } from '../js/googleDocsPartage.js';
import { creerApiTableau } from '../js/trelloApi.js';
import { envoyerArticle } from '../js/core/envoi.js';
import { ERREURS, REFUS_INTRO } from '../js/core/messages.js';

const MAINTENANT = new Date('2026-12-15T10:00:00Z');

function monter() {
  const faux = creerFauxTrello({ delaiLentMs: 0 });
  const api = creerApiTableau({ cle: 'CLE', token: 'TOK', idTableau: 'tableau-maquette', fetch: faux.fetch });
  return { faux, api };
}

function saisie(surcharge = {}) {
  return {
    nom: 'Nouvel article',
    auteur: 'Marie Dupont',
    lien: 'https://docs.google.com/document/d/abc123/edit',
    journal: 'non',
    description: '',
    date: '',
    colonne: '',
    ...surcharge,
  };
}

const nbCartes = (faux) => faux.etat.cartes.length;

describe('Intégration avec le faux Trello', () => {
  test('crée la carte en bas de « En écriture », avec un seul POST', async () => {
    const { faux, api } = monter();
    const r = await envoyerArticle(saisie({ date: '2026-12-20' }), api, MAINTENANT);
    assert.equal(r.ok, true, r.message);
    const carte = faux.etat.cartes[faux.etat.cartes.length - 1];
    assert.equal(carte.name, 'Nouvel article');
    assert.equal(carte.idList, 'col-ecriture');
    assert.equal(carte.due, '2026-12-20T17:00:00.000Z');
    assert.deepEqual(carte.piecesJointes, [saisie().lien]);
    assert.equal(faux.journal.filter((a) => a.methode === 'POST').length, 1);
  });

  test('une carte archivée du même nom ne bloque pas', async () => {
    const { api } = monter();
    assert.equal((await envoyerArticle(saisie({ nom: 'article ARCHIVÉ' }), api, MAINTENANT)).ok, true);
  });

  test('un nom déjà utilisé est refusé sans rien créer', async () => {
    const { faux, api } = monter();
    const avant = nbCartes(faux);
    const r = await envoyerArticle(saisie({ nom: ' le vélo EN VILLE ' }), api, MAINTENANT);
    assert.equal(r.message, [REFUS_INTRO, ERREURS.NOM_DEJA_UTILISE].join('\n'));
    assert.equal(nbCartes(faux), avant);
  });

  test('une carte dans une colonne supprimée ne compte plus comme doublon', async () => {
    const { faux, api } = monter();
    faux.archiverColonne('col-idees');
    assert.equal((await envoyerArticle(saisie({ nom: 'Le vélo en ville' }), api, MAINTENANT)).ok, true);
  });

  test('colonne supprimée après ouverture du formulaire', async () => {
    const { faux, api } = monter();
    faux.archiverColonne('col-relecture');
    const r = await envoyerArticle(saisie({ colonne: 'col-relecture' }), api, MAINTENANT);
    assert.equal(r.message, [REFUS_INTRO, ERREURS.COLONNE_INTROUVABLE].join('\n'));
  });

  test('une colonne ajoutée est utilisable sans changer le code', async () => {
    const { faux, api } = monter();
    faux.ajouterColonne('À illustrer');
    const colonnes = await api.listerColonnes();
    const nouvelle = colonnes.find((c) => c.name === 'À illustrer');
    const r = await envoyerArticle(saisie({ colonne: nouvelle.id }), api, MAINTENANT);
    assert.equal(r.message, 'Article envoyé sur le Trello, dans la colonne À illustrer.');
  });

  test("article pour le journal : carte créée avec l'étiquette Journal du tableau", async () => {
    const { faux, api } = monter();
    const r = await envoyerArticle(saisie({ journal: 'oui' }), api, MAINTENANT);
    assert.equal(r.ok, true, r.message);
    const carte = faux.etat.cartes[faux.etat.cartes.length - 1];
    assert.deepEqual(carte.idLabels, ['etq-journal']);
    assert.equal(faux.journal.filter((a) => a.methode === 'POST').length, 1);
  });

  test("étiquette Journal supprimée du tableau : recréée, puis posée", async () => {
    const { faux, api } = monter();
    faux.supprimerEtiquette('etq-journal');
    const r = await envoyerArticle(saisie({ journal: 'oui' }), api, MAINTENANT);
    assert.equal(r.ok, true, r.message);
    const etiquette = faux.etat.etiquettes.find((e) => e.name === 'Journal');
    const carte = faux.etat.cartes[faux.etat.cartes.length - 1];
    assert.deepEqual(carte.idLabels, [etiquette.id]);
  });

  for (const mode of ['panne', 'panne-creation', '401']) {
    test(`Trello en mode « ${mode} » : refus et aucune carte`, async () => {
      const { faux, api } = monter();
      const avant = nbCartes(faux);
      faux.definirMode(mode);
      const r = await envoyerArticle(saisie(), api, MAINTENANT);
      assert.equal(r.ok, false);
      assert.ok(r.message.endsWith(ERREURS.TRELLO_INDISPONIBLE));
      assert.equal(nbCartes(faux), avant);
    });
  }

  describe('avec le faux Google Docs', () => {
    function monterAvecGoogle(partage) {
      const { faux, api } = monter();
      const google = creerFauxGoogle({ noter: faux.noter });
      google.partage = partage;
      return { faux, api, verifier: creerVerificateurPartage({ fetch: google.fetch }) };
    }

    for (const partage of ['editeur', 'commentateur']) {
      test(`document « ${partage} » : carte créée`, async () => {
        const { faux, api, verifier } = monterAvecGoogle(partage);
        const r = await envoyerArticle(saisie(), api, MAINTENANT, verifier);
        assert.equal(r.ok, true, r.message);
        assert.ok(!r.message.includes("n'a pas pu être vérifié"));
        assert.ok(faux.journal.some((a) => a.chemin === 'docs.google.com/document/d/abc123/edit'));
      });
    }

    for (const partage of ['lecteur', 'prive']) {
      test(`document « ${partage} » : refus et aucune carte`, async () => {
        const { faux, api, verifier } = monterAvecGoogle(partage);
        const avant = nbCartes(faux);
        const r = await envoyerArticle(saisie(), api, MAINTENANT, verifier);
        assert.equal(r.message, [REFUS_INTRO, ERREURS.LIEN_PARTAGE_INSUFFISANT].join('\n'));
        assert.equal(nbCartes(faux), avant);
      });
    }

    for (const partage of ['inconnu', 'panne']) {
      test(`Google « ${partage} » : carte créée avec un avertissement`, async () => {
        const { api, verifier } = monterAvecGoogle(partage);
        const r = await envoyerArticle(saisie(), api, MAINTENANT, verifier);
        assert.equal(r.ok, true);
        assert.ok(r.message.includes("n'a pas pu être vérifié"));
      });
    }
  });
});
