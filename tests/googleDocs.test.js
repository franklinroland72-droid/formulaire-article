import { strict as assert } from 'assert';
import { describe, test } from './harness.js';
import {
  verifierLienGoogleDocs,
  LIEN_OK,
  LIEN_LECTURE_SEULE,
  LIEN_PAS_GOOGLE_DOCS,
} from '../js/core/googleDocs.js';

const ID = '1AbC-dEf_123';

describe('Lien Google Docs', () => {
  const acceptes = [
    `https://docs.google.com/document/d/${ID}/edit`,
    `https://docs.google.com/document/d/${ID}/edit/`,
    `https://docs.google.com/document/d/${ID}/edit?usp=sharing`,
    `https://docs.google.com/document/d/${ID}/edit?tab=t.0#heading=h.abc`,
    `http://docs.google.com/document/d/${ID}/edit`,
    `docs.google.com/document/d/${ID}/edit`,
  ];
  for (const lien of acceptes) {
    test(`accepte ${lien}`, () => {
      const r = verifierLienGoogleDocs(lien);
      assert.equal(r.statut, LIEN_OK);
      assert.ok(r.url.startsWith(`https://docs.google.com/document/d/${ID}/edit`));
    });
  }

  test('normalise en https', () => {
    assert.equal(
      verifierLienGoogleDocs(`docs.google.com/document/d/${ID}/edit`).url,
      `https://docs.google.com/document/d/${ID}/edit`,
    );
  });

  const lecture = [
    `https://docs.google.com/document/d/${ID}/view`,
    `https://docs.google.com/document/d/${ID}/preview`,
    'https://docs.google.com/document/d/e/2PACX-1vQabc/pub',
    'https://docs.google.com/document/d/e/2PACX-1vQabc/pubhtml',
    `https://docs.google.com/document/d/${ID}/view?usp=sharing`,
  ];
  for (const lien of lecture) {
    test(`refuse en lecture seule ${lien}`, () => {
      assert.equal(verifierLienGoogleDocs(lien).statut, LIEN_LECTURE_SEULE);
    });
  }

  const autres = [
    'pas un lien',
    'https://example.com/document/d/abc/edit',
    'https://docs.google.com.evil.com/document/d/abc/edit',
    'https://evil.com/?https://docs.google.com/document/d/abc/edit',
    `https://docs.google.com/spreadsheets/d/${ID}/edit`,
    `https://docs.google.com/presentation/d/${ID}/edit`,
    `https://docs.google.com/document/d/${ID}`,
    `https://docs.google.com/document/d/${ID}/copy`,
    `https://drive.google.com/file/d/${ID}/view`,
    `javascript:alert(1)//docs.google.com/document/d/${ID}/edit`,
    `ftp://docs.google.com/document/d/${ID}/edit`,
    `https://user:pass@docs.google.com/document/d/${ID}/edit`,
    `https://docs.google.com:8080/document/d/${ID}/edit`,
  ];
  for (const lien of autres) {
    test(`refuse comme non Google Docs ${lien}`, () => {
      assert.equal(verifierLienGoogleDocs(lien).statut, LIEN_PAS_GOOGLE_DOCS);
    });
  }
});
