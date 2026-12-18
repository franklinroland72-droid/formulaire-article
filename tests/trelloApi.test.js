import { strict as assert } from 'assert';
import { describe, test } from './harness.js';
import { creerApiTableau, ErreurTrello } from '../js/trelloApi.js';

function fauxFetch(reponse = { ok: true, status: 200, json: async () => [] }) {
  const appels = [];
  const f = async (url, options) => {
    appels.push({ url: new URL(url), options });
    if (reponse instanceof Error) throw reponse;
    return reponse;
  };
  f.appels = appels;
  return f;
}

describe('API Trello', () => {
  test('lit les colonnes ouvertes du tableau avec la clé et le token du membre', async () => {
    const f = fauxFetch({ ok: true, status: 200, json: async () => [{ id: 'l1', name: 'Idées' }] });
    const api = creerApiTableau({ cle: 'CLE', token: 'TOK', idTableau: 'b1', fetch: f });
    assert.deepEqual(await api.listerColonnes(), [{ id: 'l1', name: 'Idées' }]);
    const { url, options } = f.appels[0];
    assert.equal(options.method, 'GET');
    assert.equal(url.origin + url.pathname, 'https://api.trello.com/1/boards/b1/lists');
    assert.equal(url.searchParams.get('filter'), 'open');
    assert.equal(url.searchParams.get('key'), 'CLE');
    assert.equal(url.searchParams.get('token'), 'TOK');
  });

  test('lit les cartes visibles (non archivées) du tableau', async () => {
    const f = fauxFetch();
    await creerApiTableau({ cle: 'C', token: 'T', idTableau: 'b1', fetch: f }).listerCartesOuvertes();
    const { url } = f.appels[0];
    assert.equal(url.pathname, '/1/boards/b1/cards');
    assert.equal(url.searchParams.get('filter'), 'visible');
  });

  test('crée la carte en un seul POST avec tous ses éléments', async () => {
    const f = fauxFetch({ ok: true, status: 200, json: async () => ({ id: 'c1' }) });
    const api = creerApiTableau({ cle: 'C', token: 'T', idTableau: 'b1', fetch: f });
    const carte = { name: 'N', desc: 'D', due: '2026-12-20T17:00:00.000Z', idList: 'l2', pos: 'bottom' };
    assert.deepEqual(await api.creerCarte(carte), { id: 'c1' });
    assert.equal(f.appels.length, 1);
    const { url, options } = f.appels[0];
    assert.equal(options.method, 'POST');
    assert.equal(url.pathname, '/1/cards');
    assert.deepEqual(JSON.parse(options.body), carte);
  });

  test('lit les étiquettes du tableau et en crée une sur ce tableau', async () => {
    const f = fauxFetch({ ok: true, status: 200, json: async () => ({ id: 'e1' }) });
    const api = creerApiTableau({ cle: 'C', token: 'T', idTableau: 'b1', fetch: f });
    await api.listerEtiquettes();
    assert.equal(f.appels[0].url.pathname, '/1/boards/b1/labels');
    assert.equal(f.appels[0].options.method, 'GET');
    await api.creerEtiquette({ name: 'Journal', color: 'red' });
    assert.equal(f.appels[1].url.pathname, '/1/labels');
    assert.equal(f.appels[1].options.method, 'POST');
    assert.deepEqual(JSON.parse(f.appels[1].options.body), { name: 'Journal', color: 'red', idBoard: 'b1' });
  });

  test("n'envoie pas d'échéance quand il n'y en a pas", async () => {
    const f = fauxFetch({ ok: true, status: 200, json: async () => ({}) });
    await creerApiTableau({ cle: 'C', token: 'T', idTableau: 'b1', fetch: f }).creerCarte({ name: 'N', due: null });
    assert.ok(!('due' in JSON.parse(f.appels[0].options.body)));
  });

  test('erreur HTTP -> ErreurTrello avec le statut', async () => {
    const f = fauxFetch({ ok: false, status: 401, json: async () => ({}) });
    const api = creerApiTableau({ cle: 'C', token: 'T', idTableau: 'b1', fetch: f });
    await assert.rejects(api.listerColonnes(), (e) => e instanceof ErreurTrello && e.statut === 401);
  });

  test('erreur réseau -> ErreurTrello statut 0', async () => {
    const f = fauxFetch(new TypeError('Failed to fetch'));
    const api = creerApiTableau({ cle: 'C', token: 'T', idTableau: 'b1', fetch: f });
    await assert.rejects(api.listerColonnes(), (e) => e instanceof ErreurTrello && e.statut === 0);
  });
});
