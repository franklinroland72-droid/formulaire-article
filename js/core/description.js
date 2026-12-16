// Génère la description de la carte. Le texte saisi est échappé pour que Trello
// l'affiche tel quel, sans l'interpréter comme du Markdown ou du HTML.

// Caractères qui ont un sens en Markdown n'importe où dans une ligne.
const SPECIAUX = /[\\`*_{}\[\]()<>#|~!&]/g;
// Débuts de ligne qui créent un titre, une liste, une citation, un séparateur…
const DEBUT_BLOC = /^([-+=>]|\d+[.)])/;

function echapperLigne(ligne) {
  // Une indentation de 4 espaces ou plus créerait un bloc de code : on la retire.
  const sansIndentation = ligne.replace(/^[ \t]+/, '');
  const echappee = sansIndentation.replace(SPECIAUX, '\\$&');
  return echappee.replace(DEBUT_BLOC, (m) => m.replace(/^(\d*)(.)/, '$1\\$2'));
}

// Texte sur plusieurs lignes : chaque ligne est échappée, les sauts de ligne conservés.
export function echapperMarkdown(texte) {
  return texte
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(echapperLigne)
    .join('\n');
}

// Texte sur une ligne : les sauts de ligne éventuels deviennent des espaces.
export function echapperLigneSimple(texte) {
  return echapperLigne(texte.replace(/[\r\n]+/g, ' '));
}

// Les parenthèses et espaces casseraient le lien Markdown : on les encode.
function encoderUrl(url) {
  return url.replace(/[()\s<>]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));
}

/**
 * @param {{auteur: string, lien: string, description: string}} valeurs  déjà nettoyées et validées
 */
export function construireDescription({ auteur, lien, description }) {
  const lignes = [
    `**Auteur :** ${echapperLigneSimple(auteur)}`,
    `**Document :** [Ouvrir le document](${encoderUrl(lien)})`,
  ];
  if (description) {
    lignes.push('', '### Description', echapperMarkdown(description));
  }
  return lignes.join('\n');
}
