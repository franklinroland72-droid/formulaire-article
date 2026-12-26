// Règles de validation du formulaire. Aucune dépendance au navigateur ni à Trello.

import { ERREURS } from './messages.js?v=1.0.4';
import { aujourdhuiParis, lireDate } from './dates.js?v=1.0.4';
import { verifierLienGoogleDocs, LIEN_LECTURE_SEULE, LIEN_PAS_GOOGLE_DOCS } from './googleDocs.js?v=1.0.4';

export const LIMITES = Object.freeze({ nom: 150, auteur: 100, description: 2000 });
export const COLONNE_PAR_DEFAUT = 'En écriture';

function texte(valeur) {
  return typeof valeur === 'string' ? valeur.trim() : '';
}

// Clé de comparaison des noms : sans majuscules ni espaces en début et en fin.
export function cleNom(nom) {
  return texte(nom).normalize('NFC').toLocaleLowerCase('fr');
}

// Retire les espaces en début et en fin de chaque champ.
export function nettoyer(saisie) {
  return {
    nom: texte(saisie.nom),
    auteur: texte(saisie.auteur),
    lien: texte(saisie.lien),
    description: texte(saisie.description),
    journal: texte(saisie.journal),
    date: texte(saisie.date),
    colonne: texte(saisie.colonne),
  };
}

// Colonne « En écriture » parmi les colonnes du tableau, sinon undefined.
export function colonneParDefaut(colonnes) {
  const cle = cleNom(COLONNE_PAR_DEFAUT);
  return colonnes.find((c) => cleNom(c.name) === cle);
}

/**
 * Contrôle tous les champs et renvoie toutes les erreurs en une fois.
 *
 * @param {object} saisie   valeurs brutes du formulaire
 * @param {object} contexte { cartesOuvertes: [{name}], colonnes: [{id, name}] | null, maintenant: Date }
 *                          colonnes à null : contrôle de la colonne non fait (Trello injoignable).
 * @returns {{ valeurs: object, erreurs: Array<{champ: string, message: string}>, colonne?: object, lien?: string }}
 */
export function valider(saisie, contexte) {
  const valeurs = nettoyer(saisie);
  const { cartesOuvertes = [], colonnes = null, maintenant = new Date() } = contexte;
  const erreurs = [];
  const ajouter = (champ, message) => erreurs.push({ champ, message });

  // Nom de l'article
  if (!valeurs.nom) {
    ajouter('nom', ERREURS.NOM_VIDE);
  } else if (valeurs.nom.length > LIMITES.nom) {
    ajouter('nom', ERREURS.NOM_TROP_LONG);
  } else {
    const cle = cleNom(valeurs.nom);
    if (cartesOuvertes.some((c) => !c.closed && cleNom(c.name) === cle)) {
      ajouter('nom', ERREURS.NOM_DEJA_UTILISE);
    }
  }

  // Auteur
  if (!valeurs.auteur) {
    ajouter('auteur', ERREURS.AUTEUR_VIDE);
  } else if (valeurs.auteur.length > LIMITES.auteur) {
    ajouter('auteur', ERREURS.AUTEUR_TROP_LONG);
  }

  // Lien du document
  let lien;
  if (!valeurs.lien) {
    ajouter('lien', ERREURS.LIEN_VIDE);
  } else {
    const resultat = verifierLienGoogleDocs(valeurs.lien);
    if (resultat.statut === LIEN_LECTURE_SEULE) ajouter('lien', ERREURS.LIEN_LECTURE_SEULE);
    else if (resultat.statut === LIEN_PAS_GOOGLE_DOCS) ajouter('lien', ERREURS.LIEN_PAS_GOOGLE_DOCS);
    else lien = resultat.url;
  }

  // Article pour le journal : Oui ou Non, obligatoire
  if (valeurs.journal !== 'oui' && valeurs.journal !== 'non') {
    ajouter('journal', ERREURS.JOURNAL_VIDE);
  }

  // Description
  if (valeurs.description.length > LIMITES.description) {
    ajouter('description', ERREURS.DESCRIPTION_TROP_LONGUE);
  }

  // Date limite de relecture
  if (valeurs.date) {
    if (!lireDate(valeurs.date)) {
      ajouter('date', ERREURS.DATE_INVALIDE);
    } else if (valeurs.date < aujourdhuiParis(maintenant)) {
      ajouter('date', ERREURS.DATE_PASSEE);
    }
  }

  // Colonne : celle choisie, sinon « En écriture »
  let colonne;
  if (colonnes) {
    colonne = valeurs.colonne
      ? colonnes.find((c) => c.id === valeurs.colonne)
      : colonneParDefaut(colonnes);
    if (!colonne) ajouter('colonne', ERREURS.COLONNE_INTROUVABLE);
  }

  return { valeurs, erreurs, colonne, lien };
}
