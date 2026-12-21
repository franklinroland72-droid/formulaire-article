// Connecteur du Power-Up, chargé avec une fausse bibliothèque Power-Up de Trello.
import { strict as assert } from 'assert';
import { existsSync, readFileSync } from 'fs';
import { describe, test } from './harness.js';

// js/connector.js appelle window.TrelloPowerUp.initialize dès son chargement.
let capacites = null;
globalThis.window = {
  location: { href: 'https://exemple.github.io/formulaire-article/index.html' },
  TrelloPowerUp: {
    initialize: (c) => {
      capacites = c;
    },
  },
};
await import('../js/connector.js');
delete globalThis.window;

const COLONNES = [
  { id: 'l1', name: 'Idées' },
  { id: 'l2', name: 'En écriture' },
];
const JOURNAL = { id: 'e1', name: 'Journal', color: 'red' };

// Faux `t` : enregistre la fenêtre ouverte et les cartes affichées.
function fauxT({ cartes = [], colonnes = COLONNES } = {}) {
  const t = {
    cartesOuvertes: [],
    modales: [],
    cards: async () => cartes,
    lists: async () => colonnes,
    showCard: async (id) => {
      t.cartesOuvertes.push(id);
    },
    modal: (options) => {
      t.modales.push(options);
    },
  };
  return t;
}

const bouton = (texte) => capacites['board-buttons']().find((b) => b.text === texte);

async function ouvrirListe(t) {
  await bouton('Articles du journal').callback(t);
  assert.equal(t.modales.length, 1);
  return t.modales[0];
}

describe('Connecteur', () => {
  test('déclare les deux boutons de tableau', () => {
    const boutons = capacites['board-buttons']();
    assert.deepEqual(boutons.map((b) => b.text), ['Ajouter un article', 'Articles du journal']);
  });

  test('chaque bouton a son icône, en version claire et sombre, et les fichiers existent', () => {
    const [ajouter, journal] = capacites['board-buttons']();
    const base = 'https://exemple.github.io/formulaire-article/icones/';
    assert.deepEqual(ajouter.icon, { light: `${base}ajouter.svg`, dark: `${base}ajouter-blanc.svg` });
    assert.deepEqual(journal.icon, { light: `${base}journal.svg`, dark: `${base}journal-blanc.svg` });
    for (const b of [ajouter, journal]) {
      for (const adresse of [b.icon.light, b.icon.dark]) {
        const fichier = new URL(`../icones/${adresse.slice(base.length)}`, import.meta.url);
        assert.ok(existsSync(fichier), `${fichier.pathname} manquant`);
      }
    }
  });

  test('« Ajouter un article » : réservé aux membres qui peuvent modifier, ouvre le formulaire', () => {
    const b = bouton('Ajouter un article');
    assert.equal(b.condition, 'edit');
    const t = fauxT();
    b.callback(t);
    assert.equal(t.modales[0].url, './form.html');
  });

  describe('« Articles du journal »', () => {
    test('visible de tous les membres', () => {
      assert.equal(bouton('Articles du journal').condition, 'always');
    });

    test('liste les cartes étiquetées Journal, par ordre alphabétique, avec leur colonne et leurs autres étiquettes', async () => {
      const t = fauxT({
        cartes: [
          { id: 'c1', name: 'Zèbre', idList: 'l1', labels: [JOURNAL] },
          { id: 'c2', name: 'Pas pour le journal', idList: 'l1', labels: [{ name: 'Urgent' }] },
          { id: 'c3', name: 'Été', idList: 'l2', labels: [{ name: 'Urgent', color: 'orange' }, { name: 'journal' }] },
        ],
      });
      const popup = await ouvrirListe(t);
      assert.equal(popup.fullscreen, false, 'fenêtre modale large, pas une popup de 304 px');
      assert.equal(popup.title, undefined, 'pas de titre Trello, illisible en mode sombre : la page affiche le sien');
      assert.equal(popup.url, './journal.html');
      assert.equal(popup.search, undefined, 'pas de barre de recherche');
      assert.deepEqual(popup.args.lignes, [
        { id: 'c3', nom: 'Été', colonne: 'En écriture', etiquettes: [{ nom: 'Urgent', couleur: 'orange' }] },
        { id: 'c1', nom: 'Zèbre', colonne: 'Idées', etiquettes: [] },
      ]);
    });

    test('ignore les cartes archivées et celles des colonnes archivées', async () => {
      const t = fauxT({
        cartes: [
          { id: 'c1', name: 'Archivée', idList: 'l1', closed: true, labels: [JOURNAL] },
          { id: 'c2', name: 'Colonne archivée', idList: 'l-archivee', labels: [JOURNAL] },
          { id: 'c3', name: 'Visible', idList: 'l1', labels: [JOURNAL] },
        ],
      });
      const popup = await ouvrirListe(t);
      assert.deepEqual(popup.args.lignes.map((l) => l.nom), ['Visible']);
    });

    test('aucun article : liste vide, la fenêtre affiche un message', async () => {
      const popup = await ouvrirListe(fauxT({ cartes: [{ id: 'c1', name: 'Autre', idList: 'l1', labels: [] }] }));
      assert.equal(popup.title, undefined);
      assert.deepEqual(popup.args.lignes, []);
    });

    test('la fenêtre journal.html charge son script et son tableau', () => {
      const html = readFileSync(new URL('../journal.html', import.meta.url), 'utf8');
      assert.ok(html.includes('id="articles"'));
      assert.ok(html.includes('./js/journal.js'));
    });
  });

  test('chargé avec « ?v= », transmet la version aux fenêtres et aux icônes', async () => {
    let versionnees = null;
    globalThis.window = {
      location: { href: 'https://exemple.github.io/formulaire-article/index.html' },
      TrelloPowerUp: { initialize: (c) => (versionnees = c) },
    };
    try {
      await import('../js/connector.js?v=9.9.9');
    } finally {
      delete globalThis.window;
    }
    const [ajouter, journal] = versionnees['board-buttons']();
    assert.ok(ajouter.icon.light.endsWith('/icones/ajouter.svg?v=9.9.9'));
    assert.ok(journal.icon.dark.endsWith('/icones/journal-blanc.svg?v=9.9.9'));
    const t = fauxT();
    ajouter.callback(t);
    await journal.callback(t);
    assert.deepEqual(t.modales.map((m) => m.url), ['./form.html?v=9.9.9', './journal.html?v=9.9.9']);
  });
});
