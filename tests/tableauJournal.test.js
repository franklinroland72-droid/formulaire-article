// Tableau « Articles du journal » (js/tableauJournal.js) et fenêtre journal.html (js/journal.js),
// avec un faux DOM réduit aux méthodes qu'ils utilisent.
import { strict as assert } from 'assert';
import { readFileSync } from 'fs';
import { describe, test } from './harness.js';
import { remplirTableauJournal, AUCUN_ARTICLE } from '../js/tableauJournal.js';

class FauxElement {
  constructor(balise) {
    this.balise = balise;
    this.enfants = [];
    this.ecouteurs = {};
    this.textContent = '';
    this.className = '';
  }
  append(...noeuds) {
    this.enfants.push(...noeuds);
  }
  replaceChildren(...noeuds) {
    this.enfants = noeuds;
  }
  addEventListener(type, fn) {
    if (!this.ecouteurs[type]) this.ecouteurs[type] = [];
    this.ecouteurs[type].push(fn);
  }
  // Simule un clic sur cet élément, qui remonte vers ses parents comme dans un navigateur.
  cliquer() {
    const evenement = { target: this };
    for (let n = this; n; n = n.parent) for (const fn of n.ecouteurs.click || []) fn(evenement);
  }
  insertRow() {
    const tr = new FauxElement('tr');
    tr.parent = this;
    tr.insertCell = () => {
      const td = new FauxElement('td');
      td.parent = tr;
      td.append = (...noeuds) => {
        for (const n of noeuds) n.parent = td;
        td.enfants.push(...noeuds);
      };
      tr.enfants.push(td);
      return td;
    };
    this.enfants.push(tr);
    return tr;
  }
}

function fauxTableau({ avecCorps = true } = {}) {
  const tableau = new FauxElement('table');
  tableau.tBodies = avecCorps ? [new FauxElement('tbody')] : [];
  tableau.createTBody = () => {
    const corps = new FauxElement('tbody');
    tableau.tBodies.push(corps);
    return corps;
  };
  return tableau;
}

const LIGNES = [
  { id: 'c1', nom: 'Été', colonne: 'En écriture', etiquettes: [{ nom: 'Urgent', couleur: 'orange' }, { nom: 'Relecture', couleur: null }] },
  { id: 'c2', nom: 'Zèbre', colonne: 'Idées', etiquettes: [] },
];

// Étiquettes affichées sous la colonne : [texte, classe] de chaque pastille.
const etiquettesDe = (tr) => {
  const bloc = tr.enfants[1].enfants[1];
  return bloc ? bloc.enfants.map((p) => [p.textContent, p.className]) : [];
};

// Lecture du tableau rempli : une liste de [texte de la 1re cellule, texte de la 2e]
// (pour la 2e, le nom de la colonne, premier élément de la cellule).
const lire = (tableau) =>
  tableau.tBodies[0].enfants.map((tr) =>
    tr.enfants.map((td) => (td.enfants[0] ? td.enfants[0].textContent : td.textContent)),
  );

globalThis.document = { createElement: (balise) => new FauxElement(balise) };

describe('Tableau des articles du journal', () => {
  test('une ligne par article : nom, puis colonne', () => {
    const tableau = fauxTableau();
    remplirTableauJournal(tableau, LIGNES, () => {});
    assert.deepEqual(lire(tableau), [
      ['Été', 'En écriture'],
      ['Zèbre', 'Idées'],
    ]);
  });

  test('le nom est un bouton, la colonne est marquée pour être grisée', () => {
    const tableau = fauxTableau();
    remplirTableauJournal(tableau, LIGNES, () => {});
    const [nom, colonne] = tableau.tBodies[0].enfants[0].enfants;
    assert.equal(nom.enfants[0].balise, 'button');
    assert.equal(nom.enfants[0].type, 'button');
    assert.equal(colonne.className, 'colonne');
  });

  test('les étiquettes sont juste sous le nom de la colonne, avec leur couleur', () => {
    const tableau = fauxTableau();
    remplirTableauJournal(tableau, LIGNES, () => {});
    const [premiere, seconde] = tableau.tBodies[0].enfants;
    assert.equal(premiere.enfants[1].enfants[1].className, 'etiquettes-carte');
    assert.deepEqual(etiquettesDe(premiere), [
      ['Urgent', 'pastille pastille-orange'],
      ['Relecture', 'pastille pastille-aucune'],
    ]);
    assert.equal(seconde.enfants[1].enfants.length, 1, 'pas de bloc vide sans étiquette');
  });

  test('un clic sur le nom ouvre la carte, une seule fois', () => {
    const tableau = fauxTableau();
    const ouvertes = [];
    remplirTableauJournal(tableau, LIGNES, (id) => ouvertes.push(id));
    tableau.tBodies[0].enfants[1].enfants[0].enfants[0].cliquer();
    assert.deepEqual(ouvertes, ['c2']);
  });

  test('un clic sur la colonne ouvre aussi la carte', () => {
    const tableau = fauxTableau();
    const ouvertes = [];
    remplirTableauJournal(tableau, LIGNES, (id) => ouvertes.push(id));
    tableau.tBodies[0].enfants[0].enfants[1].cliquer();
    assert.deepEqual(ouvertes, ['c1']);
  });

  test('aucun article : un message sur toute la largeur, sans action', () => {
    const tableau = fauxTableau();
    remplirTableauJournal(tableau, [], () => assert.fail('aucune carte à ouvrir'));
    const lignes = tableau.tBodies[0].enfants;
    assert.equal(lignes.length, 1);
    const [cellule] = lignes[0].enfants;
    assert.equal(cellule.textContent, AUCUN_ARTICLE);
    assert.equal(cellule.colSpan, 2);
    assert.equal(cellule.className, 'vide');
  });

  test('remplir à nouveau remplace les lignes précédentes', () => {
    const tableau = fauxTableau();
    remplirTableauJournal(tableau, LIGNES, () => {});
    remplirTableauJournal(tableau, [LIGNES[1]], () => {});
    assert.deepEqual(lire(tableau), [['Zèbre', 'Idées']]);
  });

  test('crée le corps du tableau s\'il manque', () => {
    const tableau = fauxTableau({ avecCorps: false });
    remplirTableauJournal(tableau, LIGNES, () => {});
    assert.equal(lire(tableau).length, 2);
  });

  test('un nom contenant du HTML reste du texte', () => {
    const tableau = fauxTableau();
    remplirTableauJournal(tableau, [{ id: 'x', nom: '<b>Gras</b>', colonne: '<i>Col</i>' }], () => {});
    assert.deepEqual(lire(tableau), [['<b>Gras</b>', '<i>Col</i>']]);
  });
});

describe('Fenêtre journal.html', () => {
  test('pas de barre de recherche dans la page', () => {
    const html = readFileSync(new URL('../journal.html', import.meta.url), 'utf8');
    assert.ok(!/type="search"|<input/i.test(html));
  });

  test('affiche les lignes reçues du connecteur ; un clic ouvre la carte puis ferme la fenêtre', async () => {
    const tableau = fauxTableau();
    const ouvertes = [];
    const evenements = [];
    const fauxT = {
      arg: (nom) => (nom === 'lignes' ? LIGNES : undefined),
      showCard: async (id) => {
        ouvertes.push(id);
        evenements.push('carte');
      },
      closeModal: () => evenements.push('fermée'),
    };
    globalThis.window = { TrelloPowerUp: { iframe: () => fauxT } };
    globalThis.document.getElementById = (id) => (id === 'articles' ? tableau : null);
    try {
      await import('../js/journal.js');
    } finally {
      delete globalThis.window;
      delete globalThis.document.getElementById;
    }
    assert.deepEqual(lire(tableau), [
      ['Été', 'En écriture'],
      ['Zèbre', 'Idées'],
    ]);
    tableau.tBodies[0].enfants[0].enfants[0].enfants[0].cliquer();
    assert.deepEqual(ouvertes, ['c1']);
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(evenements, ['carte', 'fermée']);
  });
});
