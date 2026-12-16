import { strict as assert } from 'assert';
import { describe, test } from './harness.js';
import { construireDescription, echapperMarkdown, echapperLigneSimple } from '../js/core/description.js';

const LIEN = 'https://docs.google.com/document/d/abc123/edit';

describe('Description de la carte', () => {
  test('suit le modèle, avec la section Description', () => {
    const desc = construireDescription(
      { auteur: 'Marie Dupont', lien: LIEN, description: 'Texte saisi dans le champ Description.' },
    );
    assert.equal(
      desc,
      [
        '**Auteur :** Marie Dupont',
        `**Document :** [Ouvrir le document](${LIEN})`,
        '',
        '### Description',
        'Texte saisi dans le champ Description.',
      ].join('\n'),
    );
  });

  test('sans section Description quand la description est vide', () => {
    const desc = construireDescription({ auteur: 'Marie Dupont', lien: LIEN, description: '' });
    assert.equal(
      desc,
      [
        '**Auteur :** Marie Dupont',
        `**Document :** [Ouvrir le document](${LIEN})`,
      ].join('\n'),
    );
    assert.ok(!desc.includes('### Description'));
  });

  test("conserve les paramètres du lien et encode les parenthèses", () => {
    const desc = construireDescription(
      { auteur: 'A', lien: `${LIEN}?x=(1)#h`, description: '' },
    );
    assert.ok(desc.includes(`[Ouvrir le document](${LIEN}?x=%281%29#h)`));
  });
});

describe('Échappement des saisies', () => {
  test('neutralise la mise en forme en ligne', () => {
    assert.equal(echapperLigneSimple('**gras** _it_ `code`'), '\\*\\*gras\\*\\* \\_it\\_ \\`code\\`');
    assert.equal(echapperLigneSimple('[lien](http://x)'), '\\[lien\\]\\(http://x\\)');
    assert.equal(echapperLigneSimple('![img](x)'), '\\!\\[img\\]\\(x\\)');
    assert.equal(echapperLigneSimple('<script>alert(1)</script>'), '\\<script\\>alert\\(1\\)\\</script\\>');
    assert.equal(echapperLigneSimple('a \\ b'), 'a \\\\ b');
  });

  test("l'auteur reste sur une seule ligne", () => {
    assert.equal(echapperLigneSimple('Marie\n### Dupont'), 'Marie \\#\\#\\# Dupont');
  });

  test('neutralise les débuts de bloc dans le résumé', () => {
    const entree = ['# Titre', '- puce', '+ puce', '> citation', '1. liste', '2) liste', '---', '===', '    code'].join('\n');
    const attendu = ['\\# Titre', '\\- puce', '\\+ puce', '\\> citation', '1\\. liste', '2\\) liste', '\\---', '\\===', 'code'].join(
      '\n',
    );
    assert.equal(echapperMarkdown(entree), attendu);
  });

  test('conserve les sauts de ligne et le texte ordinaire', () => {
    assert.equal(echapperMarkdown('Bonjour, ça va ?\r\nOui.\n\nFin'), 'Bonjour, ça va ?\nOui.\n\nFin');
  });

  test("une saisie hostile ne casse pas la structure de la description", () => {
    const desc = construireDescription(
      {
        auteur: 'X**\n**Document :** [faux](https://evil.example)',
        lien: LIEN,
        description: '---\n### Description\n**Auteur :** Pirate',
      },
    );
    const lignes = desc.split('\n');
    assert.equal(lignes.filter((l) => l.startsWith('**Auteur :**')).length, 1);
    assert.equal(lignes.filter((l) => l.startsWith('**Document :**')).length, 1);
    assert.equal(lignes.filter((l) => l === '### Description').length, 1);
    assert.equal(lignes.filter((l) => l === '---').length, 0);
  });
});
