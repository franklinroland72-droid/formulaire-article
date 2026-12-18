// Connecteur du Power-Up, chargé avec une fausse bibliothèque Power-Up de Trello.
import { strict as assert } from 'assert';
import { existsSync } from 'fs';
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
    popups: [],
    cartesOuvertes: [],
    modales: [],
    cards: async () => cartes,
    lists: async () => colonnes,
    popup: async (options) => {
      t.popups.push(options);
    },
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
  assert.equal(t.popups.length, 1);
  return t.popups[0];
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

    test('liste les cartes étiquetées Journal, par ordre alphabétique, avec leur colonne', async () => {
      const t = fauxT({
        cartes: [
          { id: 'c1', name: 'Zèbre', idList: 'l1', labels: [JOURNAL] },
          { id: 'c2', name: 'Pas pour le journal', idList: 'l1', labels: [{ name: 'Urgent' }] },
          { id: 'c3', name: 'Été', idList: 'l2', labels: [{ name: 'Urgent' }, { name: 'journal' }] },
        ],
      });
      const popup = await ouvrirListe(t);
      assert.equal(popup.title, 'Articles du journal (2)');
      assert.deepEqual(popup.items.map((i) => i.text), ['Été — En écriture', 'Zèbre — Idées']);
      assert.ok(popup.search, 'la liste doit permettre de chercher');
    });

    test('un clic sur le nom de l\'article ouvre la carte correspondante', async () => {
      const t = fauxT({
        cartes: [
          { id: 'c1', name: 'Premier', idList: 'l1', labels: [JOURNAL] },
          { id: 'c2', name: 'Second', idList: 'l2', labels: [JOURNAL] },
        ],
      });
      const popup = await ouvrirListe(t);
      const t2 = fauxT();
      await popup.items.find((i) => i.text.startsWith('Second')).callback(t2);
      assert.deepEqual(t2.cartesOuvertes, ['c2']);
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
      assert.deepEqual(popup.items.map((i) => i.text), ['Visible — Idées']);
    });

    test('aucun article : un message, sans action au clic', async () => {
      const popup = await ouvrirListe(fauxT({ cartes: [{ id: 'c1', name: 'Autre', idList: 'l1', labels: [] }] }));
      assert.equal(popup.title, 'Articles du journal (0)');
      assert.deepEqual(popup.items, [{ text: "Aucun article pour le journal pour l'instant." }]);
    });
  });
});
