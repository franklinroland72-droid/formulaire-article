// Numéro de version dans les adresses (outils/nouvelleVersion.js) : évite que Trello garde
// d'anciens fichiers en cache.
import { strict as assert } from 'assert';
import { describe, test } from './harness.js';
import { versionner, adressesSansVersion, lireVersion } from '../outils/nouvelleVersion.js';

describe('Version des fichiers', () => {
  test('chaque script, feuille de style et module local porte la version de package.json', () => {
    assert.deepEqual(adressesSansVersion(lireVersion()), [], 'lancer : npm run nouvelle-version');
  });

  test('ajoute ou remplace « ?v= » sur les seules adresses locales', () => {
    const avant = [
      '<script src="./js/a.js"></script>',
      '<link rel="stylesheet" href="./css/b.css?v=0.9.0">',
      '<script src="https://p.trellocdn.com/power-up.min.js"></script>',
      "import { x } from './core/c.js';",
      "import { y } from '../d.js?v=0.9.0';",
      "import './e.js';",
    ].join('\n');
    assert.equal(
      versionner(avant, '2.0.0'),
      [
        '<script src="./js/a.js?v=2.0.0"></script>',
        '<link rel="stylesheet" href="./css/b.css?v=2.0.0">',
        '<script src="https://p.trellocdn.com/power-up.min.js"></script>',
        "import { x } from './core/c.js?v=2.0.0';",
        "import { y } from '../d.js?v=2.0.0';",
        "import './e.js?v=2.0.0';",
      ].join('\n'),
    );
  });
});
