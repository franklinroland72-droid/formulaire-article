import { strict as assert } from 'assert';
import { describe, test } from './harness.js';
import {
  idDocument,
  lirePartage,
  PARTAGE_EDITEUR,
  PARTAGE_COMMENTATEUR,
  PARTAGE_LECTEUR,
  PARTAGE_PRIVE,
  PARTAGE_INCONNU,
} from '../js/core/googleDocs.js';
import { creerVerificateurPartage } from '../js/googleDocsPartage.js';

const ID = '1jFpKBN1u8u_0iq1xd5lXp6gn2ROH0d09HjKAmr7elWY';
const LIEN = `https://docs.google.com/document/d/${ID}/edit?tab=t.0`;
const page = (marqueur, barreOutils = false) =>
  `<script>var _docs_flag_initialData={"docs-ecm":true,${marqueur},"docs-mwid":true};</script>` +
  (barreOutils ? '<div id="docs-toolbar" role="toolbar"></div>' : '');

describe('Partage : lecture de la réponse de Google', () => {
  test("extrait l'identifiant du document", () => {
    assert.equal(idDocument(LIEN), ID);
  });

  test('éditeur : modifiable par tous ceux qui ont le lien', () => {
    assert.equal(lirePartage({ status: 200 }, page('"docs-smheo":true', true)), PARTAGE_EDITEUR);
  });

  test('commentateur : barre d\'outils sans droit de modification', () => {
    assert.equal(lirePartage({ status: 200 }, page('"docs-smheo":false', true)), PARTAGE_COMMENTATEUR);
  });

  test('barre d\'outils seule (valeur docs-smheo disparue) : au moins commentateur', () => {
    assert.equal(lirePartage({ status: 200 }, page('"docs-autre":true', true)), PARTAGE_COMMENTATEUR);
  });

  test('lecteur : ni modification ni barre d\'outils', () => {
    assert.equal(lirePartage({ status: 200 }, page('"docs-smheo":false')), PARTAGE_LECTEUR);
  });

  test('privé : 401, 403, 404 ou redirection vers la connexion', () => {
    for (const status of [401, 403, 404]) assert.equal(lirePartage({ status }), PARTAGE_PRIVE);
    assert.equal(lirePartage({ status: 0, type: 'opaqueredirect' }), PARTAGE_PRIVE);
  });

  test('valeur introuvable ou réponse inattendue : inconnu', () => {
    assert.equal(lirePartage({ status: 200 }, page('"docs-autre":true')), PARTAGE_INCONNU);
    assert.equal(lirePartage({ status: 500 }), PARTAGE_INCONNU);
    assert.equal(lirePartage({ status: 429 }), PARTAGE_INCONNU);
  });
});

describe('Partage : appel à Google', () => {
  test('demande la page /edit sans cookies et sans suivre les redirections', async () => {
    const appels = [];
    const verifier = creerVerificateurPartage({
      fetch: async (url, init) => {
        appels.push({ url, init });
        return { status: 200, text: async () => page('"docs-smheo":true', true) };
      },
    });
    assert.equal(await verifier(LIEN), PARTAGE_EDITEUR);
    assert.equal(appels.length, 1);
    assert.equal(appels[0].url, `https://docs.google.com/document/d/${ID}/edit`);
    assert.equal(appels[0].init.credentials, 'omit');
    assert.equal(appels[0].init.redirect, 'manual');
  });

  test('Google injoignable : inconnu, sans exception', async () => {
    const verifier = creerVerificateurPartage({
      fetch: async () => {
        throw new TypeError('Failed to fetch');
      },
    });
    assert.equal(await verifier(LIEN), PARTAGE_INCONNU);
  });

  test('Google trop lent : abandon après le délai, inconnu', async () => {
    const verifier = creerVerificateurPartage({
      delaiMs: 20,
      fetch: (url, { signal }) =>
        new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('abort')))),
    });
    assert.equal(await verifier(LIEN), PARTAGE_INCONNU);
  });
});
