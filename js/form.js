// Page du formulaire, ouverte dans une fenêtre de Trello.
// Ce fichier ne fait que relier la page au déroulé testé dans js/core/.
import { CONFIG } from './config.js?v=1.0.4';
import { creerApiTableau } from './trelloApi.js?v=1.0.4';
import { creerVerificateurPartage } from './googleDocsPartage.js?v=1.0.4';
import { envoyerArticle } from './core/envoi.js?v=1.0.4';
import { colonneParDefaut } from './core/validation.js?v=1.0.4';
import { aujourdhuiParis } from './core/dates.js?v=1.0.4';
import { ERREURS, REFUS_INTRO } from './core/messages.js?v=1.0.4';

const t = window.TrelloPowerUp.iframe({ appKey: CONFIG.cleApi, appName: CONFIG.nomApplication });
const restApi = t.getRestApi();
const verifierPartage = creerVerificateurPartage();

const el = (id) => document.getElementById(id);
const formulaire = el('formulaire');
const zoneMessage = el('message');
const boutonValider = el('bouton-valider');
const selectColonne = el('colonne');
const CHAMPS = ['nom', 'auteur', 'lien', 'journal', 'description', 'date', 'colonne'];

// « journal » est un groupe de deux boutons radio : l'erreur se marque sur le groupe,
// le curseur va sur « Oui ».
const zoneDuChamp = (champ) => (champ === 'journal' ? el('champ-journal') : el(champ));
const focusDuChamp = (champ) => (champ === 'journal' ? el('journal-oui') : el(champ));

let apiTableau = null;
let envoiEnCours = false;

function afficher(section) {
  el('chargement').hidden = section !== 'chargement';
  el('autorisation').hidden = section !== 'autorisation';
  formulaire.hidden = section !== 'formulaire';
}

// Message affiché : la première ligne, puis une ligne par problème. Toujours en texte brut.
function afficherMessage(type, texte) {
  const [titre, ...lignes] = texte.split('\n');
  zoneMessage.replaceChildren();
  const p = document.createElement('p');
  p.textContent = titre;
  zoneMessage.append(p);
  if (lignes.length) {
    const ul = document.createElement('ul');
    for (const ligne of lignes) {
      const li = document.createElement('li');
      li.textContent = ligne;
      ul.append(li);
    }
    zoneMessage.append(ul);
  }
  zoneMessage.className = type;
  zoneMessage.hidden = false;
}

function marquerErreurs(champsEnErreur = []) {
  for (const champ of CHAMPS) {
    const enErreur = champsEnErreur.includes(champ);
    document.querySelector(`.champ[data-champ="${champ}"]`).classList.toggle('en-erreur', enErreur);
    zoneDuChamp(champ).setAttribute('aria-invalid', String(enErreur));
  }
}

function mettreAJourCompteur() {
  el('compteur').textContent = el('description').value.length.toLocaleString('fr-FR');
}

// La liste est lue sur le tableau à chaque ouverture du formulaire.
async function chargerColonnes() {
  const colonnes = await apiTableau.listerColonnes();
  const choixPrecedent = selectColonne.value;
  selectColonne.replaceChildren();
  for (const c of colonnes) {
    const option = document.createElement('option');
    option.value = c.id;
    option.textContent = c.name;
    selectColonne.append(option);
  }
  const parDefaut = colonneParDefaut(colonnes) || colonnes[0];
  const garde = colonnes.find((c) => c.id === choixPrecedent);
  if (garde || parDefaut) selectColonne.value = (garde || parDefaut).id;
}

function reinitialiser() {
  formulaire.reset();
  const colonnes = [...selectColonne.options].map((o) => ({ id: o.value, name: o.textContent }));
  const parDefaut = colonneParDefaut(colonnes) || colonnes[0];
  if (parDefaut) selectColonne.value = parDefaut.id;
  mettreAJourCompteur();
  marquerErreurs([]);
}

function lireSaisie() {
  const saisie = {};
  for (const champ of CHAMPS) {
    if (champ === 'journal') {
      const coche = formulaire.querySelector('input[name="journal"]:checked');
      saisie.journal = coche ? coche.value : '';
    } else {
      saisie[champ] = el(champ).value;
    }
  }
  return saisie;
}

async function surEnvoi(evenement) {
  evenement.preventDefault();
  if (envoiEnCours) return;
  envoiEnCours = true;
  boutonValider.disabled = true;
  zoneMessage.hidden = true;
  try {
    const resultat = await envoyerArticle(lireSaisie(), apiTableau, new Date(), verifierPartage);
    if (resultat.ok) {
      reinitialiser();
      afficherMessage('confirmation', resultat.message);
    } else {
      marquerErreurs(resultat.champsEnErreur);
      afficherMessage('refus', resultat.message);
      const premier = resultat.champsEnErreur[0];
      if (premier) focusDuChamp(premier).focus();
    }
  } catch (e) {
    console.error(e);
    afficherMessage('refus', `${REFUS_INTRO}\n${ERREURS.TRELLO_INDISPONIBLE}`);
  } finally {
    envoiEnCours = false;
    boutonValider.disabled = false;
  }
}

async function ouvrirFormulaire() {
  afficher('chargement');
  const token = await restApi.getToken();
  apiTableau = creerApiTableau({ cle: CONFIG.cleApi, token, idTableau: t.getContext().board });
  el('date').min = aujourdhuiParis();
  try {
    await chargerColonnes();
  } catch (e) {
    if (e.statut === 401) {
      // Autorisation révoquée ou expirée : on la redemande.
      await restApi.clearToken();
      afficher('autorisation');
      return;
    }
    afficherMessage('refus', `${REFUS_INTRO}\n${ERREURS.TRELLO_INDISPONIBLE}`);
  }
  afficher('formulaire');
  el('nom').focus();
}

async function demarrer() {
  formulaire.addEventListener('submit', surEnvoi);
  el('description').addEventListener('input', mettreAJourCompteur);
  el('bouton-autoriser').addEventListener('click', async () => {
    try {
      await restApi.authorize({ scope: 'read,write', expiration: 'never' });
      await ouvrirFormulaire();
    } catch (e) {
      console.error(e);
    }
  });

  if (await restApi.isAuthorized()) {
    await ouvrirFormulaire();
  } else {
    afficher('autorisation');
  }
}

demarrer().catch((e) => {
  console.error(e);
  afficher('formulaire');
  afficherMessage('refus', `${REFUS_INTRO}\n${ERREURS.TRELLO_INDISPONIBLE}`);
});
