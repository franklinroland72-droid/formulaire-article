// Google Docs pour la maquette. En mode 'reel', la demande part vraiment chez
// Google : le lien saisi est vérifié pour de bon. Dans les autres modes, une
// réponse simulée imite celle de Google pour un visiteur anonyme.
//
// partage : 'reel' | 'editeur' | 'commentateur' | 'lecteur' | 'prive' | 'inconnu' (indices introuvables) | 'panne'

function page(marqueur, barreOutils = false) {
  const barre = barreOutils ? '<div id="docs-toolbar"></div>' : '';
  const html = `<!DOCTYPE html><html><head><script>var _docs_flag_initialData={${marqueur}};</script></head><body>${barre}</body></html>`;
  return { status: 200, ok: true, type: 'cors', text: async () => html };
}

export function creerFauxGoogle({ noter = () => {}, vraiFetch = null } = {}) {
  const faux = { partage: vraiFetch ? 'reel' : 'editeur' };

  faux.fetch = async (adresse, init) => {
    const url = new URL(adresse);
    if (faux.partage === 'reel') {
      try {
        const r = await vraiFetch(adresse, init);
        noter('GET', url, `${r.type === 'opaqueredirect' ? 'redirection' : r.status} (vrai Google)`, r.ok ? 'succes' : 'echec');
        return r;
      } catch (e) {
        noter('GET', url, `pas de réponse (vrai Google : ${e.message})`, 'echec');
        throw e;
      }
    }
    if (faux.partage === 'panne') {
      noter('GET', url, 'pas de réponse', 'echec');
      throw new TypeError('Failed to fetch');
    }
    const reponses = {
      editeur: () => page('"docs-smheo":true', true),
      commentateur: () => page('"docs-smheo":false', true),
      lecteur: () => page('"docs-smheo":false'),
      inconnu: () => page('"docs-autre":true'),
      prive: () => ({ status: 401, ok: false, type: 'cors', text: async () => '' }),
    };
    const r = reponses[faux.partage]();
    noter('GET', url, String(r.status), r.ok ? 'succes' : 'echec');
    return r;
  };

  return faux;
}
