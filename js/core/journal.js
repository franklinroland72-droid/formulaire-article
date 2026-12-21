// Étiquette « Journal » : posée sur la carte quand l'article est pour le journal,
// et lue par le bouton « Articles du journal ». Aucune dépendance au navigateur.

export const ETIQUETTE_JOURNAL = Object.freeze({ name: 'Journal', color: 'red' });

function cle(nom) {
  return typeof nom === 'string' ? nom.trim().normalize('NFC').toLocaleLowerCase('fr') : '';
}

// Vrai si l'étiquette s'appelle « Journal », sans tenir compte des majuscules ni des espaces.
export function estEtiquetteJournal(etiquette) {
  return Boolean(etiquette) && cle(etiquette.name) === cle(ETIQUETTE_JOURNAL.name);
}

// Étiquette « Journal » parmi celles du tableau, sinon undefined.
export function trouverEtiquetteJournal(etiquettes) {
  return (etiquettes || []).find(estEtiquetteJournal);
}

// Cartes qui portent l'étiquette, triées par nom.
export function cartesDuJournal(cartes) {
  return (cartes || [])
    .filter((c) => !c.closed && (c.labels || []).some(estEtiquetteJournal))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

// Lignes de la liste « Articles du journal » : cartes étiquetées des colonnes ouvertes,
// avec le nom de leur colonne et leurs autres étiquettes (toutes sauf « Journal »).
// `colonnes` ne contient que les colonnes ouvertes.
export function lignesDuJournal(cartes, colonnes) {
  const nomColonne = new Map((colonnes || []).map((c) => [c.id, c.name]));
  return cartesDuJournal(cartes)
    .filter((c) => nomColonne.has(c.idList))
    .map((c) => ({
      id: c.id,
      nom: c.name,
      colonne: nomColonne.get(c.idList),
      etiquettes: (c.labels || [])
        .filter((e) => e && !estEtiquetteJournal(e))
        .map((e) => ({ nom: e.name || '', couleur: e.color || null })),
    }));
}
