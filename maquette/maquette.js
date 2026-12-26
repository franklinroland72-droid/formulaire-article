// Maquette : charge le vrai form.html dans un cadre, en remplaçant uniquement
// la bibliothèque Power-Up de Trello et l'accès réseau par des simulations.
import { creerFauxTrello, creerFauxPowerUp } from './fauxTrello.js';
import { creerFauxGoogle } from './fauxGoogle.js';
import { lignesDuJournal, trouverEtiquetteJournal } from '../js/core/journal.js';
import { remplirTableauJournal } from '../js/tableauJournal.js';

const faux = creerFauxTrello();
const fauxGoogle = creerFauxGoogle({ noter: faux.noter, vraiFetch: window.fetch.bind(window) });
let autorise = true;

const el = (id) => document.getElementById(id);
const caseAutorise = el('autorise');

window.__maquette = {
  fetch: (adresse, init) =>
    new URL(adresse).hostname === 'docs.google.com' ? fauxGoogle.fetch(adresse, init) : faux.fetch(adresse, init),
  TrelloPowerUp: creerFauxPowerUp(faux, {
    autorise: () => autorise,
    setAutorise: (v) => {
      autorise = v;
      caseAutorise.checked = v;
    },
  }),
};

// --- Formulaire ---------------------------------------------------------

const SCRIPT_POWER_UP = /<script src="https:\/\/p\.trellocdn\.com\/power-up\.min\.js"><\/script>/;
const INJECTION = `<base href="${new URL('../', window.location.href).href}">
  <script>
    window.TrelloPowerUp = parent.__maquette.TrelloPowerUp;
    window.fetch = parent.__maquette.fetch;
  </script>`;

async function chargerFormulaire() {
  const html = await (await fetch('../form.html', { cache: 'no-store' })).text();
  if (!SCRIPT_POWER_UP.test(html)) {
    throw new Error('form.html ne charge plus power-up.min.js comme attendu : adapter maquette.js.');
  }
  const page = html.replace(SCRIPT_POWER_UP, '').replace(/<head>/, `<head>\n  ${INJECTION}`);
  el('formulaire').srcdoc = page;
}

// --- Affichage du tableau -------------------------------------------------

function formaterEcheance(iso) {
  return new Date(iso).toLocaleString('fr-FR', {
    timeZone: 'Europe/Paris',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function creer(balise, props = {}, enfants = []) {
  const n = document.createElement(balise);
  Object.assign(n, props);
  n.append(...enfants);
  return n;
}

function carteDom(carte) {
  const pied = creer('div', { className: 'carte-pied' }, [
    carte.due ? creer('span', { className: 'echeance', textContent: `⏰ ${formaterEcheance(carte.due)} (Paris)` }) : '',
    creer('button', { type: 'button', textContent: 'Archiver', onclick: () => faux.archiverCarte(carte.id) }),
  ]);
  const etiquettes = carte.idLabels
    .map((id) => faux.etat.etiquettes.find((e) => e.id === id))
    .filter(Boolean)
    .map((e) => creer('span', { className: `etiquette etiquette-${e.color || 'aucune'}`, textContent: e.name }));
  const enfants = [
    etiquettes.length ? creer('div', { className: 'etiquettes' }, etiquettes) : '',
    creer('div', { className: 'carte-titre', textContent: carte.name }),
    pied,
  ];
  for (const url of carte.piecesJointes || []) {
    enfants.push(creer('a', { className: 'piece-jointe', href: url, target: '_blank', rel: 'noopener', textContent: `📎 ${url}` }));
  }
  if (carte.desc) {
    enfants.push(
      creer('details', { open: carte.id === faux.derniereCarte }, [
        creer('summary', { textContent: 'Description (Markdown brut)' }),
        creer('pre', { textContent: carte.desc }),
      ]),
    );
  }
  const dom = creer('div', { className: `carte${carte.id === faux.derniereCarte ? ' nouvelle' : ''}` }, enfants);
  dom.dataset.carte = carte.id;
  return dom;
}

function afficherTableau() {
  const { colonnes, cartes } = faux.etat;
  el('tableau').replaceChildren(
    ...colonnes
      .filter((c) => !c.closed)
      .map((col) =>
        creer('div', { className: 'colonne' }, [
          creer('div', { className: 'colonne-entete' }, [
            creer('span', { textContent: col.name }),
            creer('button', {
              type: 'button',
              textContent: 'Supprimer',
              title: 'Archive la colonne, comme une suppression dans Trello',
              onclick: () => faux.archiverColonne(col.id),
            }),
          ]),
          ...cartes.filter((c) => c.idList === col.id && !c.closed).map(carteDom),
        ]),
      ),
  );

  const colonnesFermees = new Set(colonnes.filter((c) => c.closed).map((c) => c.id));
  el('archives').replaceChildren(
    ...cartes
      .filter((c) => c.closed || colonnesFermees.has(c.idList))
      .map((c) => creer('li', { textContent: c.closed ? c.name : `${c.name} (colonne supprimée)` })),
  );

  el('journal').replaceChildren(
    ...faux.journal.map((a) =>
      creer('li', { className: a.classe }, [
        creer('code', { textContent: `${a.methode} ${a.chemin}` }),
        ` → ${a.resultat}`,
      ]),
    ),
  );

  document.querySelector(`input[name="mode"][value="${faux.mode}"]`).checked = true;
}

// --- Commandes ------------------------------------------------------------

document.querySelectorAll('input[name="mode"]').forEach((radio) => {
  radio.addEventListener('change', () => faux.definirMode(radio.value));
});

document.querySelectorAll('input[name="partage"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    fauxGoogle.partage = radio.value;
  });
});

caseAutorise.addEventListener('change', () => {
  autorise = caseAutorise.checked;
  chargerFormulaire();
});

el('ajout-colonne').addEventListener('submit', (e) => {
  e.preventDefault();
  const nom = el('nom-colonne').value.trim();
  if (nom) faux.ajouterColonne(nom);
  el('nom-colonne').value = '';
});

el('supprimer-journal').addEventListener('click', () => {
  const etiquette = trouverEtiquetteJournal(faux.etat.etiquettes);
  if (etiquette) faux.supprimerEtiquette(etiquette.id);
});

// Même tableau que la fenêtre du vrai bouton (journal.html), à partir des cartes simulées.
function afficherArticlesDuJournal() {
  const { cartes, colonnes, etiquettes } = faux.etat;
  const avecEtiquettes = cartes.map((c) => ({ ...c, labels: c.idLabels.map((id) => etiquettes.find((e) => e.id === id)).filter(Boolean) }));
  const lignes = lignesDuJournal(avecEtiquettes, colonnes.filter((c) => !c.closed));
  const tableau = el('articles-journal');
  tableau.hidden = false;
  remplirTableauJournal(tableau, lignes, (id) => {
    const carte = document.querySelector(`[data-carte="${id}"]`);
    if (carte) carte.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}
el('voir-journal').addEventListener('click', afficherArticlesDuJournal);
faux.surChangement(() => {
  if (!el('articles-journal').hidden) afficherArticlesDuJournal();
});

el('recharger').addEventListener('click', chargerFormulaire);
el('reinitialiser').addEventListener('click', () => {
  faux.reinitialiser();
  faux.definirMode('normal');
  fauxGoogle.partage = 'reel';
  document.querySelector('input[name="partage"][value="reel"]').checked = true;
  autorise = true;
  caseAutorise.checked = true;
  chargerFormulaire();
});

faux.surChangement(afficherTableau);
afficherTableau();
chargerFormulaire().catch((e) => {
  el('formulaire').srcdoc = `<p style="font-family:sans-serif;color:#ae2e24;padding:16px">${e.message}</p>`;
});
