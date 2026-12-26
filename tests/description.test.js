import { strict as assert } from 'assert';
import { describe, test } from './harness.js';
import { construireDescription, echapperMarkdown, echapperLigneSimple } from '../js/core/description.js';

describe('Description de la carte', () => {
  test('suit le modèle, avec le texte de la description après une ligne vide', () => {
    const desc = construireDescription(
      { auteur: 'Marie Dupont', description: 'Texte saisi dans le champ Description.' },
    );
    assert.equal(
      desc,
      [
        '**Auteur :** Marie Dupont',
        '',
        'Texte saisi dans le champ Description.',
      ].join('\n'),
    );
  });

  test('sans ligne vide ni texte quand la description est vide', () => {
    const desc = construireDescription({ auteur: 'Marie Dupont', description: '' });
    assert.equal(
      desc,
      [
        '**Auteur :** Marie Dupont',
      ].join('\n'),
    );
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
        description: '---\n### Description\n**Auteur :** Pirate',
      },
    );
    const lignes = desc.split('\n');
    assert.equal(lignes.filter((l) => l.startsWith('**Auteur :**')).length, 1);
    assert.equal(lignes.filter((l) => l.startsWith('**Document :**')).length, 0);
    assert.equal(lignes.filter((l) => l.startsWith('#')).length, 0);
    assert.equal(lignes.filter((l) => l === '---').length, 0);
  });
});
