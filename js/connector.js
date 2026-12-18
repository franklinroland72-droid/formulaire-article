// Connecteur du Power-Up : ajoute au tableau les boutons « Ajouter un article »
// et « Articles du journal ».
import { CONFIG } from './config.js';
import { cartesDuJournal } from './core/journal.js';

// Trello affiche l'icône « dark » sur un fond sombre (version blanche), « light » sur un fond clair.
const icone = (nom) => ({
  dark: new URL(`./icones/${nom}-blanc.svg`, window.location.href).href,
  light: new URL(`./icones/${nom}.svg`, window.location.href).href,
});
const ICONE_AJOUTER = icone('ajouter');
const ICONE_JOURNAL = icone('journal');

// Liste des cartes qui portent l'étiquette « Journal ». Un clic ouvre la carte.
// Lue par la bibliothèque Power-Up, sans appel à l'API REST ni autorisation.
async function afficherArticlesDuJournal(t) {
  const [cartes, colonnes] = await Promise.all([t.cards('id', 'name', 'labels', 'idList', 'closed'), t.lists('id', 'name')]);
  const nomColonne = new Map(colonnes.map((c) => [c.id, c.name]));
  const articles = cartesDuJournal(cartes).filter((c) => nomColonne.has(c.idList));
  const items = articles.length
    ? articles.map((c) => ({
        text: `${c.name} — ${nomColonne.get(c.idList)}`,
        callback: (t2) => t2.showCard(c.id),
      }))
    : [{ text: "Aucun article pour le journal pour l'instant." }];
  return t.popup({
    title: `Articles du journal (${articles.length})`,
    items,
    search: { count: 10, placeholder: 'Chercher un article', empty: 'Aucun article trouvé' },
  });
}

window.TrelloPowerUp.initialize(
  {
    'board-buttons': () => [
      {
        icon: ICONE_AJOUTER,
        text: 'Ajouter un article',
        // Seuls les membres qui peuvent modifier le tableau voient le bouton.
        condition: 'edit',
        callback: (t) =>
          t.modal({
            title: 'Ajouter un article',
            url: './form.html',
            height: 720,
            fullscreen: false,
          }),
      },
      {
        icon: ICONE_JOURNAL,
        text: 'Articles du journal',
        // Simple lecture : visible de tous les membres du tableau.
        condition: 'always',
        callback: afficherArticlesDuJournal,
      },
    ],
  },
  { appKey: CONFIG.cleApi, appName: CONFIG.nomApplication },
);
