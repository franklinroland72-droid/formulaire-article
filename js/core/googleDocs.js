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
// La page /edit, lue sans être connecté, montre ce qu'un visiteur anonyme peut faire :
// - la valeur interne "docs-smheo" vaut true s'il peut modifier (Éditeur) ;
// - la barre d'outils (id="docs-toolbar") n'est présente que s'il peut au moins
//   commenter (Éditeur ou Commentateur) ; un Lecteur ne l'a pas.
// Un document privé renvoie une erreur 401 ou une redirection vers la connexion.
// Ces indices ne sont pas documentés par Google : s'ils disparaissent, on ne bloque pas.

export const PARTAGE_EDITEUR = 'editeur';
export const PARTAGE_COMMENTATEUR = 'commentateur';
export const PARTAGE_LECTEUR = 'lecteur';
export const PARTAGE_PRIVE = 'prive';
export const PARTAGE_INCONNU = 'inconnu';

const MARQUEUR_EDITION = /"docs-smheo":(true|false)/;
const MARQUEUR_BARRE_OUTILS = /id="docs-toolbar"/;

/**
 * @param {{status: number, type?: string}} reponse  réponse de fetch (redirect: 'manual')
 * @param {string} [html]  corps de la page, si status 200
 */
export function lirePartage(reponse, html = '') {
  if (reponse.type === 'opaqueredirect' || [401, 403, 404].includes(reponse.status)) return PARTAGE_PRIVE;
  if (reponse.status !== 200) return PARTAGE_INCONNU;
  const edition = html.match(MARQUEUR_EDITION);
  if (edition && edition[1] === 'true') return PARTAGE_EDITEUR;
  if (MARQUEUR_BARRE_OUTILS.test(html)) return PARTAGE_COMMENTATEUR;
  if (edition) return PARTAGE_LECTEUR;
  return PARTAGE_INCONNU;
}
