// Déroulé d'un envoi : lecture du tableau et du partage du document, validation,
// création de la carte. Les accès à Trello et à Google sont injectés, ce qui
// permet de tester sans réseau.

import { valider } from './validation.js?v=1.0.4';
import { construireDescription } from './description.js?v=1.0.4';
import { echeanceParis } from './dates.js?v=1.0.4';
import {
  verifierLienGoogleDocs,
  LIEN_OK,
  PARTAGE_LECTEUR,
  PARTAGE_PRIVE,
  PARTAGE_INCONNU,
} from './googleDocs.js?v=1.0.4';
import { ETIQUETTE_JOURNAL, trouverEtiquetteJournal } from './journal.js?v=1.0.4';
import { ERREURS, REFUS_INTRO, AVERTISSEMENT_PARTAGE_NON_VERIFIE, confirmation } from './messages.js?v=1.0.4';

/**
 * @typedef {object} ApiTableau
 * @property {() => Promise<Array<{id: string, name: string}>>} listerColonnes   colonnes ouvertes
 * @property {() => Promise<Array<{name: string, closed?: boolean}>>} listerCartesOuvertes
 * @property {() => Promise<Array<{id: string, name: string}>>} listerEtiquettes
 * @property {(etiquette: {name: string, color: string}) => Promise<{id: string}>} creerEtiquette
 * @property {(carte: object) => Promise<object>} creerCarte  un seul appel à Trello
 */

const pourLeJournal = (saisie) => typeof saisie.journal === 'string' && saisie.journal.trim() === 'oui';

// Vérifie le partage seulement si le lien a la bonne forme ; sans vérificateur, rien.
function lancerVerificationPartage(saisie, verifierPartage) {
  if (!verifierPartage) return Promise.resolve(null);
  const { statut, url } = verifierLienGoogleDocs(typeof saisie.lien === 'string' ? saisie.lien.trim() : '');
  if (statut !== LIEN_OK) return Promise.resolve(null);
  return verifierPartage(url).catch(() => PARTAGE_INCONNU);
}

function erreurPartage(partage) {
  return partage === PARTAGE_LECTEUR || partage === PARTAGE_PRIVE
    ? [{ champ: 'lien', message: ERREURS.LIEN_PARTAGE_INSUFFISANT }]
    : [];
}

// Erreurs dans l'ordre des champs du formulaire.
const ORDRE = ['nom', 'auteur', 'lien', 'journal', 'description', 'date', 'colonne'];
function ordonner(erreurs) {
  const rang = (e) => (e.champ ? ORDRE.indexOf(e.champ) : ORDRE.length);
  return erreurs.map((e, i) => ({ e, i })).sort((a, b) => rang(a.e) - rang(b.e) || a.i - b.i).map(({ e }) => e);
}

function refus(erreurs) {
  return {
    ok: false,
    erreurs,
    champsEnErreur: [...new Set(erreurs.map((e) => e.champ).filter(Boolean))],
    message: [REFUS_INTRO, ...erreurs.map((e) => e.message)].join('\n'),
  };
}

// Construit les paramètres de la carte à partir de valeurs validées.
// idEtiquetteJournal : étiquette à poser quand l'article est pour le journal.
export function preparerCarte(resultat, idEtiquetteJournal = null) {
  const { valeurs, colonne, lien } = resultat;
  const carte = {
    name: valeurs.nom,
    desc: construireDescription({ auteur: valeurs.auteur, description: valeurs.description }),
    due: valeurs.date ? echeanceParis(valeurs.date) : null,
    idList: colonne.id,
    pos: 'bottom',
    // Trello joint ce lien à la carte dès sa création, dans le même appel.
    urlSource: lien,
  };
  if (valeurs.journal === 'oui' && idEtiquetteJournal) carte.idLabels = [idEtiquetteJournal];
  return carte;
}

/**
 * @param {object} saisie   valeurs brutes du formulaire
 * @param {ApiTableau} api
 * @param {Date} [maintenant]
 * @param {(url: string) => Promise<string>} [verifierPartage]  renvoie une valeur PARTAGE_* ; absent : pas de contrôle
 * @returns {Promise<{ok: boolean, message: string, erreurs?: Array, champsEnErreur?: string[], carte?: object}>}
 */
export async function envoyerArticle(saisie, api, maintenant = new Date(), verifierPartage = null) {
  const partageEnCours = lancerVerificationPartage(saisie, verifierPartage);
  let colonnes;
  let cartesOuvertes;
  let etiquettes;
  try {
    // Les étiquettes ne sont lues que si l'article est pour le journal.
    [colonnes, cartesOuvertes, etiquettes] = await Promise.all([
      api.listerColonnes(),
      api.listerCartesOuvertes(),
      pourLeJournal(saisie) ? api.listerEtiquettes() : [],
    ]);
  } catch (e) {
    // On signale quand même les erreurs de saisie détectables sans Trello.
    const { erreurs } = valider(saisie, { cartesOuvertes: [], colonnes: null, maintenant });
    const partage = await partageEnCours;
    return refus([...ordonner([...erreurs, ...erreurPartage(partage)]), { champ: null, message: ERREURS.TRELLO_INDISPONIBLE }]);
  }

  const resultat = valider(saisie, { cartesOuvertes, colonnes, maintenant });
  const partage = await partageEnCours;
  const erreurs = [...resultat.erreurs, ...erreurPartage(partage)];
  if (erreurs.length > 0) return refus(ordonner(erreurs));

  let carte;
  try {
    let idEtiquette = null;
    if (resultat.valeurs.journal === 'oui') {
      // Étiquette absente du tableau : on la crée. Si la création de la carte
      // échoue ensuite, il reste seulement une étiquette vide, réutilisée au prochain envoi.
      const etiquette = trouverEtiquetteJournal(etiquettes) || (await api.creerEtiquette({ ...ETIQUETTE_JOURNAL }));
      idEtiquette = etiquette.id;
    }
    carte = await api.creerCarte(preparerCarte(resultat, idEtiquette));
  } catch (e) {
    return refus([{ champ: null, message: ERREURS.TRELLO_INDISPONIBLE }]);
  }

  const avertissements = partage === PARTAGE_INCONNU ? [AVERTISSEMENT_PARTAGE_NON_VERIFIE] : [];
  return { ok: true, message: confirmation(resultat.colonne.name, avertissements, resultat.valeurs.journal === 'oui'), carte };
}
