// Contrôle d'un lien Google Docs : sa forme, puis son partage réel.

export const LIEN_OK = 'ok';
export const LIEN_PAS_GOOGLE_DOCS = 'pas-google-docs';
export const LIEN_LECTURE_SEULE = 'lecture-seule';

const CHEMIN_EDITION = /^\/document\/d\/[A-Za-z0-9_-]+\/edit\/?$/;
const CHEMIN_LECTURE = /^\/document\/d\/.+\/(view|preview|pub|pubhtml)\/?$/;

function analyser(texte) {
  const avecSchema = /^[a-z][a-z0-9+.-]*:/i.test(texte) ? texte : `https://${texte}`;
  try {
    return new URL(avecSchema);
  } catch (e) {
    return null;
  }
}

// Renvoie { statut, url } ; url est le lien normalisé quand statut vaut LIEN_OK.
export function verifierLienGoogleDocs(texte) {
  const url = analyser(texte);
  if (!url || !['https:', 'http:'].includes(url.protocol) || url.hostname !== 'docs.google.com') {
    return { statut: LIEN_PAS_GOOGLE_DOCS };
  }
  if (url.username || url.password || (url.port && url.port !== '443')) {
    return { statut: LIEN_PAS_GOOGLE_DOCS };
  }
  if (CHEMIN_LECTURE.test(url.pathname)) {
    return { statut: LIEN_LECTURE_SEULE };
  }
  if (!CHEMIN_EDITION.test(url.pathname)) {
    return { statut: LIEN_PAS_GOOGLE_DOCS };
  }
  url.protocol = 'https:';
  return { statut: LIEN_OK, url: url.href };
}

// Identifiant du document dans un lien déjà accepté par verifierLienGoogleDocs.
export function idDocument(url) {
  const m = new URL(url).pathname.match(/^\/document\/d\/([A-Za-z0-9_-]+)\//);
  return m ? m[1] : null;
}

// --- Partage réel du document ----------------------------------------------
// La page /edit, lue sans être connecté, contient la valeur interne "docs-smheo" :
// true si un visiteur anonyme peut modifier le document (« Tous les utilisateurs
// disposant du lien : Éditeur »), false s'il ne peut que lire ou commenter.
// Un document privé renvoie une erreur 401 ou une redirection vers la connexion.
// Cette valeur n'est pas documentée par Google : si elle disparaît, on ne bloque pas.

export const PARTAGE_EDITEUR = 'editeur';
export const PARTAGE_NON_MODIFIABLE = 'non-modifiable';
export const PARTAGE_PRIVE = 'prive';
export const PARTAGE_INCONNU = 'inconnu';

const MARQUEUR_EDITION = /"docs-smheo":(true|false)/;

/**
 * @param {{status: number, type?: string}} reponse  réponse de fetch (redirect: 'manual')
 * @param {string} [html]  corps de la page, si status 200
 */
export function lirePartage(reponse, html = '') {
  if (reponse.type === 'opaqueredirect' || [401, 403, 404].includes(reponse.status)) return PARTAGE_PRIVE;
  if (reponse.status !== 200) return PARTAGE_INCONNU;
  const m = html.match(MARQUEUR_EDITION);
  if (!m) return PARTAGE_INCONNU;
  return m[1] === 'true' ? PARTAGE_EDITEUR : PARTAGE_NON_MODIFIABLE;
}
