// Fenêtre « Articles du journal », ouverte par le bouton de tableau (js/connector.js).
// Les lignes arrivent toutes prêtes du connecteur ; un clic ferme la fenêtre et ouvre la carte.
import { CONFIG } from './config.js?v=1.0.1';
import { remplirTableauJournal } from './tableauJournal.js?v=1.0.1';

const t = window.TrelloPowerUp.iframe({ appKey: CONFIG.cleApi, appName: CONFIG.nomApplication });
remplirTableauJournal(document.getElementById('articles'), t.arg('lignes') || [], (id) =>
  Promise.resolve(t.showCard(id)).then(() => t.closeModal()),
);
