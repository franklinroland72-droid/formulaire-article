// Connecteur du Power-Up : ajoute au tableau les boutons « Ajouter un article »
// et « Articles du journal ».
import { CONFIG } from './config.js?v=1.0.4';
import { lignesDuJournal } from './core/journal.js?v=1.0.4';

// Version des fichiers, lue dans l'adresse de ce script (index.html charge « connector.js?v=… ») :
// elle est transmise aux fenêtres pour que Trello ne garde pas d'anciennes pages en cache.
// Voir outils/nouvelleVersion.js.
const VERSION = new URL(import.meta.url).searchParams.get('v');
const versionnee = (adresse) => (VERSION ? `${adresse}?v=${VERSION}` : adresse);

// Trello affiche l'icône « dark » sur un fond sombre (version blanche), « light » sur un fond clair.
const icone = (nom) => ({
  dark: new URL(versionnee(`./icones/${nom}-blanc.svg`), window.location.href).href,
  light: new URL(versionnee(`./icones/${nom}.svg`), window.location.href).href,
});
const ICONE_AJOUTER = icone('ajouter');
const ICONE_JOURNAL = icone('journal');

// Liste des cartes qui portent l'étiquette « Journal », en tableau : nom de l'article,
// puis sa colonne et ses autres étiquettes. Un clic ouvre la carte (journal.html).
// Fenêtre modale : une popup de Trello a une largeur fixe (304 px), trop étroite pour les titres.
// Lue par la bibliothèque Power-Up, sans appel à l'API REST ni autorisation.
async function afficherArticlesDuJournal(t) {
  const [cartes, colonnes] = await Promise.all([t.cards('id', 'name', 'labels', 'idList', 'closed'), t.lists('id', 'name')]);
  const lignes = lignesDuJournal(cartes, colonnes);
  // Pas de titre Trello : illisible en mode sombre ; journal.html affiche le sien.
  return t.modal({
    url: versionnee('./journal.html'),
    args: { lignes },
    height: Math.min(96 + Math.max(lignes.length, 1) * 56, 656),
    fullscreen: false,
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
          // Pas de titre Trello : illisible en mode sombre ; form.html affiche le sien.
          t.modal({
            url: versionnee('./form.html'),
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
