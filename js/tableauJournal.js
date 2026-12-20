// Remplit le tableau « Articles du journal » : nom de l'article à gauche, colonne à droite.
// Partagé par la fenêtre du vrai tableau (js/journal.js) et la maquette.
export const AUCUN_ARTICLE = "Aucun article pour le journal pour l'instant.";

export function remplirTableauJournal(tableau, lignes, ouvrirCarte) {
  const corps = tableau.tBodies[0] || tableau.createTBody();
  corps.replaceChildren();
  if (!lignes.length) {
    const cellule = corps.insertRow().insertCell();
    cellule.colSpan = 2;
    cellule.className = 'vide';
    cellule.textContent = AUCUN_ARTICLE;
    return;
  }
  for (const ligne of lignes) {
    const tr = corps.insertRow();
    const nom = tr.insertCell();
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.textContent = ligne.nom;
    bouton.addEventListener('click', () => ouvrirCarte(ligne.id));
    nom.append(bouton);
    const colonne = tr.insertCell();
    colonne.className = 'colonne';
    colonne.textContent = ligne.colonne;
    tr.addEventListener('click', (e) => {
      if (e.target !== bouton) ouvrirCarte(ligne.id);
    });
  }
}
