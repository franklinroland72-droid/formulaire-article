// Fenêtre « Articles du journal », ouverte par le bouton de tableau (js/connector.js).
// Les lignes arrivent toutes prêtes du connecteur ; un clic ferme la fenêtre et ouvre la carte.
import { CONFIG } from './config.js?v=1.0.4';
import { remplirTableauJournal } from './tableauJournal.js?v=1.0.4';

const t = window.TrelloPowerUp.iframe({ appKey: CONFIG.cleApi, appName: CONFIG.nomApplication });
const lignes = t.arg('lignes') || [];
const titre = document.getElementById('titre');
if (titre) titre.textContent = `Articles du journal (${lignes.length})`;
remplirTableauJournal(document.getElementById('articles'), lignes, (id) =>
  Promise.resolve(t.showCard(id)).then(() => t.closeModal()),
);
