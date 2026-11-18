import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_FTS_QUERY_BYTES, MAX_FTS_SHORT_TERM_QUERY_TERMS, addObservation, createSession, findCandidates, searchObservationPreviews, searchObservations, searchPrompts,
} from '../../../src/store/index.js';
import { openTempStore } from './helpers.js';

const tooLarge = (pattern) => (err) => err.code === 'fts_query_too_large' && pattern.test(err.message) && /shorten the query and retry$/.test(err.message);

test('los topes son 64 KiB y 768 términos cortos', () => {
  assert.equal(MAX_FTS_QUERY_BYTES, 65_536);
  assert.equal(MAX_FTS_SHORT_TERM_QUERY_TERMS, 768);
});

test('la búsqueda de observaciones acepta el límite exacto y rechaza lo que lo supera, en bytes UTF-8', (t) => {
  const store = openTempStore(t);
  for (const search of [searchObservations, searchObservationPreviews]) {
    assert.deepEqual(search(store, 'a'.repeat(65_536)), []);
    assert.throws(() => search(store, 'a'.repeat(65_537)), tooLarge(/^fts query too large: got 65537 bytes; maximum is 65536 bytes/));
    assert.throws(() => search(store, 'é'.repeat(32_769)), tooLarge(/got 65538 bytes/));
    assert.deepEqual(search(store, 'x '.repeat(768)), []);
    assert.throws(() => search(store, 'x '.repeat(769)), tooLarge(/got 769 terms; maximum is 768 terms for short-term search/));
  }
  // Sin términos cortos no hay tope de términos: la ruta FTS no lo necesita.
  assert.deepEqual(searchObservations(store, 'abc '.repeat(800)), []);
});

test('la búsqueda de prompts aplica los mismos topes', (t) => {
  const store = openTempStore(t);
  assert.deepEqual(searchPrompts(store, 'a'.repeat(65_536)), []);
  assert.throws(() => searchPrompts(store, 'a'.repeat(65_537)), tooLarge(/got 65537 bytes/));
  assert.throws(() => searchPrompts(store, 'x '.repeat(769)), tooLarge(/got 769 terms/));
});

test('findCandidates rechaza un texto de consulta demasiado grande', (t) => {
  const store = openTempStore(t);
  createSession(store, 's1', 'demo', '/tmp/demo');
  const { id } = addObservation(store, { session_id: 's1', type: 'decision', title: 'Redis cache', content: 'c', project: 'demo' });
  assert.throws(() => findCandidates(store, id, { query: 'a'.repeat(65_537), skip_insert: true }), tooLarge(/got 65537 bytes/));
});
