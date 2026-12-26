import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { check, CODES } from '../scripts/make-languages.js';

test('every translation says everything the English says, and nothing extra', () => {
  const english = JSON.parse(fs.readFileSync('i18n/en.json', 'utf8'));
  for (const code of Object.keys(CODES).filter((c) => fs.existsSync(`i18n/${c}.json`))) check(code);
  assert.throws(() => check('xx', english, { ...english, home_title: '' }), /missing/);
  assert.throws(() => check('xx', english, { ...english, more: 'x' }), /extra/);
});
