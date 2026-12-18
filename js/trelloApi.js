// Accès à l'API REST de Trello avec la clé du Power-Up et le token du membre.
// Chaque membre autorise le Power-Up avec son propre compte : aucun token partagé.

const BASE = 'https://api.trello.com/1';
const DELAI_MS = 15000;

export class ErreurTrello extends Error {
  constructor(message, statut) {
    super(message);
    this.name = 'ErreurTrello';
    this.statut = statut;
  }
}

/**
 * @param {{cle: string, token: string, idTableau: string, fetch?: Function, delaiMs?: number}} options
 */
export function creerApiTableau({ cle, token, idTableau, fetch: f = globalThis.fetch, delaiMs = DELAI_MS }) {
  async function appeler(methode, chemin, { query = {}, corps } = {}) {
    const params = new URLSearchParams({ ...query, key: cle, token });
    const controleur = typeof AbortController === 'function' ? new AbortController() : null;
    const minuteur = controleur ? setTimeout(() => controleur.abort(), delaiMs) : null;
    let reponse;
    try {
      reponse = await f(`${BASE}${chemin}?${params}`, {
        method: methode,
        headers: corps ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
        body: corps ? JSON.stringify(corps) : undefined,
        signal: controleur ? controleur.signal : undefined,
      });
    } catch (e) {
      throw new ErreurTrello(`Trello injoignable : ${e.message}`, 0);
    } finally {
      if (minuteur) clearTimeout(minuteur);
    }
    if (!reponse.ok) {
      throw new ErreurTrello(`Trello a répondu ${reponse.status}`, reponse.status);
    }
    return reponse.json();
  }

  const id = encodeURIComponent(idTableau);

  return {
    listerColonnes: () => appeler('GET', `/boards/${id}/lists`, { query: { filter: 'open', fields: 'name' } }),
    // Cartes non archivées des colonnes non archivées.
    listerCartesOuvertes: () =>
      appeler('GET', `/boards/${id}/cards`, { query: { filter: 'visible', fields: 'name,closed' } }),
    listerEtiquettes: () =>
      appeler('GET', `/boards/${id}/labels`, { query: { fields: 'name,color', limit: '1000' } }),
    creerEtiquette: ({ name, color }) => appeler('POST', '/labels', { corps: { name, color, idBoard: idTableau } }),
    creerCarte: (carte) => {
      const corps = { ...carte };
      if (corps.due == null) delete corps.due;
      return appeler('POST', '/cards', { corps });
    },
  };
}
