// Faux Trello pour la maquette : un tableau en mémoire et un faux `fetch`
// qui répond aux mêmes adresses que l'API REST utilisée par js/trelloApi.js.

export const DONNEES_INITIALES = Object.freeze({
  colonnes: [
    { id: 'col-idees', name: 'Idées', closed: false },
    { id: 'col-ecriture', name: 'En écriture', closed: false },
    { id: 'col-relecture', name: 'En relecture', closed: false },
    { id: 'col-publie', name: 'Publié', closed: false },
  ],
  etiquettes: [
    { id: 'etq-journal', name: 'Journal', color: 'red' },
    { id: 'etq-urgent', name: 'Urgent', color: 'orange' },
  ],
  cartes: [
    { id: 'c-1', name: 'Le vélo en ville', idList: 'col-idees', closed: false, due: null, desc: '', idLabels: [] },
    { id: 'c-2', name: 'Histoire du quartier', idList: 'col-ecriture', closed: false, due: null, desc: '', idLabels: ['etq-journal', 'etq-urgent'] },
    { id: 'c-3', name: 'Entretien avec la bibliothécaire', idList: 'col-relecture', closed: false, due: null, desc: '', idLabels: [] },
    { id: 'c-4', name: 'Article archivé', idList: 'col-publie', closed: true, due: null, desc: '', idLabels: [] },
  ],
});

function copie(donnees) {
  return JSON.parse(JSON.stringify(donnees));
}

function reponse(status, corps) {
  return { ok: status >= 200 && status < 300, status, json: async () => copie(corps) };
}

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {{delaiLentMs?: number}} [options]
 * mode : 'normal' | 'lent' | 'panne' | 'panne-creation' | '401'
 */
export function creerFauxTrello({ delaiLentMs = 3000 } = {}) {
  const faux = {
    etat: copie(DONNEES_INITIALES),
    mode: 'normal',
    journal: [],
    derniereCarte: null,
    ecouteurs: new Set(),
    compteur: 100,
  };

  const prevenir = () => faux.ecouteurs.forEach((f) => f());

  faux.surChangement = (f) => faux.ecouteurs.add(f);
  faux.reinitialiser = () => {
    faux.etat = copie(DONNEES_INITIALES);
    faux.journal = [];
    faux.derniereCarte = null;
    prevenir();
  };
  faux.definirMode = (mode) => {
    faux.mode = mode;
    prevenir();
  };
  faux.ajouterColonne = (name) => {
    faux.etat.colonnes.push({ id: `col-${++faux.compteur}`, name, closed: false });
    prevenir();
  };
  faux.archiverColonne = (id) => {
    const c = faux.etat.colonnes.find((x) => x.id === id);
    if (c) c.closed = true;
    prevenir();
  };
  // Supprimer une étiquette la retire aussi des cartes, comme dans Trello.
  faux.supprimerEtiquette = (id) => {
    faux.etat.etiquettes = faux.etat.etiquettes.filter((e) => e.id !== id);
    for (const c of faux.etat.cartes) c.idLabels = c.idLabels.filter((x) => x !== id);
    prevenir();
  };
  faux.archiverCarte = (id) => {
    const c = faux.etat.cartes.find((x) => x.id === id);
    if (c) c.closed = true;
    prevenir();
  };

  function noter(methode, url, resultat, classe) {
    const chemin = url.hostname === 'api.trello.com' ? url.pathname : `${url.hostname}${url.pathname}`;
    faux.journal.push({ methode, chemin, resultat, classe });
    prevenir();
  }
  faux.noter = noter; // aussi utilisé par le faux Google

  function traiter(methode, url, corps) {
    if (!url.searchParams.get('key') || !url.searchParams.get('token') || faux.mode === '401') {
      return reponse(401, { message: 'invalid token' });
    }
    const chemin = url.pathname;
    const filtre = url.searchParams.get('filter');

    let m = chemin.match(/^\/1\/boards\/[^/]+\/lists$/);
    if (methode === 'GET' && m) {
      const colonnes = faux.etat.colonnes.filter((c) => filtre !== 'open' || !c.closed);
      return reponse(200, colonnes.map(({ id, name }) => ({ id, name })));
    }

    m = chemin.match(/^\/1\/boards\/[^/]+\/cards$/);
    if (methode === 'GET' && m) {
      const ouvertes = new Set(faux.etat.colonnes.filter((c) => !c.closed).map((c) => c.id));
      const cartes = faux.etat.cartes.filter((c) => filtre !== 'visible' || (!c.closed && ouvertes.has(c.idList)));
      return reponse(200, cartes.map(({ id, name, closed }) => ({ id, name, closed })));
    }

    m = chemin.match(/^\/1\/boards\/[^/]+\/labels$/);
    if (methode === 'GET' && m) {
      return reponse(200, faux.etat.etiquettes);
    }

    if (methode === 'POST' && chemin === '/1/labels') {
      if (faux.mode === 'panne-creation') return null;
      if (!corps || !corps.idBoard || typeof corps.name !== 'string') return reponse(400, { message: 'invalid label' });
      const etiquette = { id: `etq-${++faux.compteur}`, name: corps.name, color: corps.color || null };
      faux.etat.etiquettes.push(etiquette);
      return reponse(200, etiquette);
    }

    if (methode === 'POST' && chemin === '/1/cards') {
      if (faux.mode === 'panne-creation') return null;
      const colonne = faux.etat.colonnes.find((c) => c.id === corps.idList && !c.closed);
      if (!colonne || !corps.name) return reponse(400, { message: 'invalid value for idList' });
      const idLabels = corps.idLabels || [];
      if (!idLabels.every((id) => faux.etat.etiquettes.some((e) => e.id === id))) {
        return reponse(400, { message: 'invalid value for idLabels' });
      }
      const carte = {
        id: `c-${++faux.compteur}`,
        name: corps.name,
        desc: corps.desc || '',
        due: corps.due || null,
        idList: corps.idList,
        idLabels,
        piecesJointes: corps.urlSource ? [corps.urlSource] : [],
        closed: false,
      };
      if (corps.pos === 'top') faux.etat.cartes.unshift(carte);
      else faux.etat.cartes.push(carte);
      faux.derniereCarte = carte.id;
      return reponse(200, carte);
    }

    return reponse(404, { message: 'not found' });
  }

  faux.fetch = async (adresse, init = {}) => {
    const url = new URL(adresse);
    const methode = (init.method || 'GET').toUpperCase();
    if (faux.mode === 'lent') await attendre(delaiLentMs);
    if (faux.mode === 'panne') {
      noter(methode, url, 'pas de réponse', 'echec');
      throw new TypeError('Failed to fetch');
    }
    const corps = init.body ? JSON.parse(init.body) : undefined;
    const r = traiter(methode, url, corps);
    if (!r) {
      noter(methode, url, 'pas de réponse', 'echec');
      throw new TypeError('Failed to fetch');
    }
    noter(methode, url, String(r.status), r.ok ? 'succes' : 'echec');
    return r;
  };

  return faux;
}

// Faux TrelloPowerUp : juste ce que js/form.js utilise.
export function creerFauxPowerUp(faux, { autorise = () => true, setAutorise = () => {} } = {}) {
  return {
    iframe: () => ({
      getContext: () => ({ board: 'tableau-maquette' }),
      getRestApi: () => ({
        isAuthorized: async () => autorise(),
        authorize: async () => {
          setAutorise(true);
          return 'token-maquette';
        },
        getToken: async () => (autorise() ? 'token-maquette' : null),
        clearToken: async () => {
          setAutorise(false);
          // Une fois l'autorisation redonnée, Trello répond de nouveau.
          if (faux.mode === '401') faux.definirMode('normal');
        },
      }),
    }),
  };
}
