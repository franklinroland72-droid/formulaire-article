// Fenêtre « Articles du journal », ouverte par le bouton de tableau (js/connector.js).
// Les lignes arrivent toutes prêtes du connecteur ; un clic ouvre la carte.
import { CONFIG } from './config.js';
import { remplirTableauJournal } from './tableauJournal.js';

const t = window.TrelloPowerUp.iframe({ appKey: CONFIG.cleApi, appName: CONFIG.nomApplication });
remplirTableauJournal(document.getElementById('articles'), t.arg('lignes') || [], (id) => t.showCard(id));
t.render(() => t.sizeTo('#articles'));
