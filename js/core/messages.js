// Textes affichés au contributeur. Un seul endroit pour les modifier.

export const REFUS_INTRO = "L'article n'a pas été ajouté.";

export const ERREURS = Object.freeze({
  NOM_VIDE: "Le nom de l'article est obligatoire.",
  NOM_TROP_LONG: "Le nom de l'article dépasse 150 caractères.",
  NOM_DEJA_UTILISE: 'Un article portant ce nom existe déjà sur le tableau.',
  AUTEUR_VIDE: "L'auteur est obligatoire.",
  AUTEUR_TROP_LONG: "L'auteur dépasse 100 caractères.",
  LIEN_VIDE: 'Le lien du document est obligatoire.',
  LIEN_PAS_GOOGLE_DOCS: 'Le lien du document doit être un lien Google Docs.',
  LIEN_LECTURE_SEULE:
    'Le lien du document est un lien de lecture : copiez le lien depuis le document ouvert en mode édition.',
  LIEN_PARTAGE_INSUFFISANT:
    "Le document n'est pas ouvert aux commentaires : dans Google Docs, Partager → Accès général → « Tous les utilisateurs disposant du lien » → Commentateur ou Éditeur.",
  JOURNAL_VIDE: "Indiquez si l'article est pour le journal : Oui ou Non.",
  DESCRIPTION_TROP_LONGUE: 'La description dépasse 2 000 caractères.',
  DATE_INVALIDE: "La date limite de relecture n'est pas une date valide.",
  DATE_PASSEE: 'La date limite de relecture est déjà passée.',
  COLONNE_INTROUVABLE: "La colonne choisie n'existe plus : rechargez la page.",
  TRELLO_INDISPONIBLE: "Trello n'a pas répondu : réessayez dans quelques minutes.",
});

export const AVERTISSEMENT_PARTAGE_NON_VERIFIE =
  "Le partage du document n'a pas pu être vérifié : assurez-vous que tous ceux qui ont le lien peuvent le commenter ou le modifier.";

export function confirmation(nomColonne, avertissements = [], pourLeJournal = false) {
  const etiquette = pourLeJournal ? ", avec l'étiquette Journal" : '';
  return [`Article envoyé sur le Trello, dans la colonne ${nomColonne}${etiquette}.`, ...avertissements].join('\n');
}
