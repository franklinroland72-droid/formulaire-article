// Lecture du partage réel d'un document Google Docs (Éditeur, Commentateur,
// Lecteur, privé), sans clé ni compte :
// la page /edit est demandée sans cookies, comme par un visiteur anonyme.
import { idDocument, lirePartage, PARTAGE_INCONNU } from './core/googleDocs.js?v=1.0.1';

const DELAI_MS = 10000;

/**
 * @param {{fetch?: Function, delaiMs?: number}} [options]
 * @returns {(url: string) => Promise<string>}  une des valeurs PARTAGE_* ; jamais d'exception
 */
export function creerVerificateurPartage({ fetch: f = globalThis.fetch, delaiMs = DELAI_MS } = {}) {
  return async function verifierPartage(url) {
    const id = idDocument(url);
    if (!id) return PARTAGE_INCONNU;
    const controleur = typeof AbortController === 'function' ? new AbortController() : null;
    const minuteur = controleur ? setTimeout(() => controleur.abort(), delaiMs) : null;
    try {
      const reponse = await f(`https://docs.google.com/document/d/${encodeURIComponent(id)}/edit`, {
        credentials: 'omit', // sinon le membre connecté à Google serait reconnu
        redirect: 'manual', // une redirection vers la connexion = document privé
        cache: 'no-store',
        signal: controleur ? controleur.signal : undefined,
      });
      const html = reponse.status === 200 ? await reponse.text() : '';
      return lirePartage(reponse, html);
    } catch (e) {
      return PARTAGE_INCONNU; // Google injoignable ou trop lent : on ne bloque pas
    } finally {
      if (minuteur) clearTimeout(minuteur);
    }
  };
}
