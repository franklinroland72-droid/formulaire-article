import { strict as assert } from 'assert';
import { describe, test } from './harness.js';
import { estEtiquetteJournal, trouverEtiquetteJournal, cartesDuJournal, lignesDuJournal } from '../js/core/journal.js';

describe('Étiquette Journal', () => {
  test('reconnue sans tenir compte des majuscules ni des espaces', () => {
    assert.equal(estEtiquetteJournal({ name: ' JOURNAL ' }), true);
    assert.equal(estEtiquetteJournal({ name: 'Journal de bord' }), false);
    assert.equal(estEtiquetteJournal({ name: '' }), false);
    assert.equal(estEtiquetteJournal(null), false);
  });

  test('trouvée parmi les étiquettes du tableau', () => {
    assert.equal(trouverEtiquetteJournal([{ id: 'a', name: 'Urgent' }, { id: 'b', name: 'journal' }]).id, 'b');
    assert.equal(trouverEtiquetteJournal([]), undefined);
    assert.equal(trouverEtiquetteJournal(undefined), undefined);
  });

  test('cartes du journal : seulement les ouvertes étiquetées, par ordre alphabétique', () => {
    const cartes = [
      { id: '1', name: 'Zèbre', labels: [{ name: 'Journal' }] },
      { id: '2', name: 'Sans étiquette', labels: [] },
      { id: '3', name: 'Archivée', closed: true, labels: [{ name: 'Journal' }] },
      { id: '4', name: 'Été', labels: [{ name: 'Urgent' }, { name: 'Journal' }] },
      { id: '5', name: 'Sans champ labels' },
    ];
    assert.deepEqual(cartesDuJournal(cartes).map((c) => c.id), ['4', '1']);
  });

  test('lignes du journal : nom et colonne, sans les colonnes absentes (archivées)', () => {
    const cartes = [
      { id: '1', name: 'B', idList: 'l1', labels: [{ name: 'Journal' }] },
      { id: '2', name: 'A', idList: 'l-archivee', labels: [{ name: 'Journal' }] },
      { id: '3', name: 'C', idList: 'l2', labels: [] },
    ];
    assert.deepEqual(lignesDuJournal(cartes, [{ id: 'l1', name: 'Idées' }, { id: 'l2', name: 'Prêt' }]), [{ id: '1', nom: 'B', colonne: 'Idées' }]);
    assert.deepEqual(lignesDuJournal(cartes, undefined), []);
  });
});
