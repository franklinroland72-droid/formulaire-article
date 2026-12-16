import { strict as assert } from 'assert';
import { describe, test } from './harness.js';
import { lireDate, aujourdhuiParis, echeanceParis } from '../js/core/dates.js';

describe('Dates', () => {
  test('lit une date AAAA-MM-JJ valide', () => {
    assert.deepEqual(lireDate('2026-12-15'), { annee: 2026, mois: 12, jour: 15 });
    assert.deepEqual(lireDate('2028-02-29'), { annee: 2028, mois: 2, jour: 29 });
  });

  test('refuse les dates inexistantes ou mal formées', () => {
    for (const t of ['2026-02-30', '2027-02-29', '2026-13-01', '2026-00-10', '15/12/2026', '2026-1-5', '', 'demain']) {
      assert.equal(lireDate(t), null, t);
    }
  });

  test("échéance à 18 h heure de Paris en hiver (UTC+1)", () => {
    assert.equal(echeanceParis('2026-12-20'), '2026-12-20T17:00:00.000Z');
  });

  test("échéance à 18 h heure de Paris en été (UTC+2)", () => {
    assert.equal(echeanceParis('2027-07-14'), '2027-07-14T16:00:00.000Z');
  });

  test("échéance les jours de changement d'heure", () => {
    assert.equal(echeanceParis('2027-03-28'), '2027-03-28T16:00:00.000Z'); // passage à l'heure d'été
    assert.equal(echeanceParis('2027-10-31'), '2027-10-31T17:00:00.000Z'); // passage à l'heure d'hiver
  });

  test('échéance : refuse une date invalide', () => {
    assert.throws(() => echeanceParis('2026-02-30'));
  });

  test("aujourd'hui est calculé à l'heure de Paris", () => {
    // 23 h 30 UTC le 15 décembre = 0 h 30 le 16 décembre à Paris
    assert.equal(aujourdhuiParis(new Date('2026-12-15T23:30:00Z')), '2026-12-16');
    assert.equal(aujourdhuiParis(new Date('2026-12-15T22:59:00Z')), '2026-12-15');
  });
});
