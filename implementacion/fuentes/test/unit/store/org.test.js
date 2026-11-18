import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  LOCAL_CHUNK_TARGET_KEY, Store, addObservation, applyPulledChunk, createSession, enrollProject, exportData, exportToJsonValue, getObservation,
  importData, listProjectsWithStats, migrateCopy, parseExportData, searchObservationPreviews, searchObservations, compactSearchProjection,
} from '../../../src/store/index.js';
import { newMutation } from '../../../src/store/sync-chunks.js';
import { detectProjectFull } from '../../../src/project/detect.js';
import { openTempStore, tempDir } from './helpers.js';

const save = (store, extra = {}) => addObservation(store, {
  session_id: 's1', type: 'decision', title: 'Decisión de caché', content: 'usar redis para la caché', project: 'demo', ...extra,
});
const orgOf = (store, id) => store.db.get('SELECT org FROM observations WHERE id = ?', id).org;

function world(t) {
  const store = openTempStore(t);
  createSession(store, 's1', 'demo', '/tmp/demo');
  return store;
}

test('una base anterior a org gana la columna y el índice al abrir, sin tocar las filas', (t) => {
  const dataDir = join(tempDir(t), 'data');
  let store = Store.open({ dataDir, log: () => {} });
  createSession(store, 's1', 'demo', '/tmp/demo');
  const { id } = save(store);
  store.close();
  const raw = new DatabaseSync(join(dataDir, 'odin.db'));
  raw.exec('DROP INDEX idx_obs_org; ALTER TABLE observations DROP COLUMN org;');
  raw.close();

  store = Store.open({ dataDir, log: () => {} });
  t.after(() => store.close());
  assert.ok(store.db.all('PRAGMA table_info(observations)').some((c) => c.name === 'org'));
  assert.ok(store.db.get("SELECT 1 AS ok FROM sqlite_master WHERE type = 'index' AND name = 'idx_obs_org'"));
  assert.equal(orgOf(store, id), null);
  assert.equal('org' in getObservation(store, id), false, 'una observación sin organización no publica la clave');
});

test('save guarda la organización recortada y la observación la expone', (t) => {
  const store = world(t);
  const { id } = save(store, { org: '  acme  ' });
  assert.equal(orgOf(store, id), 'acme');
  assert.equal(getObservation(store, id).org, 'acme');
  const { id: plain } = save(store, { title: 'Otra', content: 'otra cosa' });
  assert.equal(orgOf(store, plain), null);
});

test('topic_key y la deduplicación distinguen la organización', (t) => {
  const store = world(t);
  const a = save(store, { topic_key: 'arch/cache', org: 'acme' }).id;
  const b = save(store, { topic_key: 'arch/cache', org: 'globex' }).id;
  assert.notEqual(a, b, 'el mismo topic_key en otra organización es otra observación');
  const again = save(store, { topic_key: 'arch/cache', org: 'acme', content: 'revisado' }).id;
  assert.equal(again, a);
  assert.equal(store.db.get('SELECT revision_count FROM observations WHERE id = ?', a).revision_count, 2);

  const d1 = save(store, { title: 'Dup', content: 'igual' }).id;
  const d2 = save(store, { title: 'Dup', content: 'igual', org: 'acme' }).id;
  const d3 = save(store, { title: 'Dup', content: 'igual' }).id;
  assert.notEqual(d1, d2);
  assert.equal(d3, d1);
  assert.equal(store.db.get('SELECT duplicate_count FROM observations WHERE id = ?', d1).duplicate_count, 2);
});

test('la búsqueda filtra por organización en FTS, LIKE y topic_key directo', (t) => {
  const store = world(t);
  save(store, { title: 'Caché acme', content: 'redis en acme', topic_key: 'arch/cache', org: 'acme' });
  save(store, { title: 'Caché globex', content: 'redis en globex', topic_key: 'arch/cache', org: 'globex' });
  save(store, { title: 'Caché libre', content: 'redis sin organización', topic_key: 'arch/cache-libre' });

  assert.equal(searchObservations(store, 'redis').length, 3);
  const fts = searchObservations(store, 'redis', { org: ' acme ' });
  assert.deepEqual(fts.map((r) => r.org), ['acme']);
  assert.deepEqual(searchObservations(store, 'en', { org: 'globex' }).map((r) => r.title), ['Caché globex']);
  assert.deepEqual(searchObservations(store, 'arch/cache', { org: 'globex' }).map((r) => r.org), ['globex']);

  const previews = searchObservationPreviews(store, 'redis');
  const libre = previews.find((r) => r.title === 'Caché libre');
  assert.equal('org' in libre, false);
  const compact = compactSearchProjection(previews, {});
  assert.equal(compact.find((r) => r.title === 'Caché acme').org, 'acme');
  assert.equal('org' in compact.find((r) => r.title === 'Caché libre'), false);
});

test('listProjectsWithStats con organización solo lista proyectos con observaciones suyas', (t) => {
  const store = world(t);
  createSession(store, 's2', 'otro', '/tmp/otro');
  save(store, { org: 'acme' });
  save(store, { title: 'b', content: 'b' });
  addObservation(store, { session_id: 's2', type: 'decision', title: 'c', content: 'c', project: 'otro' });

  assert.deepEqual(listProjectsWithStats(store).map((p) => p.name).sort(), ['demo', 'otro']);
  const scoped = listProjectsWithStats(store, ' acme ');
  assert.deepEqual(scoped.map((p) => ({ name: p.name, obs: p.observation_count, sessions: p.session_count })), [{ name: 'demo', obs: 1, sessions: 1 }]);
  assert.deepEqual(listProjectsWithStats(store, 'nadie'), []);
});

test('la exportación incluye org solo cuando existe y la importación la conserva si la copia no la trae', (t) => {
  const source = world(t);
  const { id } = save(source, { org: 'acme' });
  save(source, { title: 'sin', content: 'sin organización' });
  const exported = exportToJsonValue(exportData(source));
  const withOrg = exported.observations.find((o) => o.id === id);
  assert.equal(withOrg.org, 'acme');
  const keys = Object.keys(withOrg);
  assert.equal(keys.indexOf('org'), keys.indexOf('scope') + 1, 'org va justo después de scope');
  assert.equal('org' in exported.observations.find((o) => o.title === 'sin'), false);

  const target = openTempStore(t);
  importData(target, parseExportData(JSON.stringify(exported)));
  const syncId = withOrg.sync_id;
  assert.equal(target.db.get('SELECT org FROM observations WHERE sync_id = ?', syncId).org, 'acme');

  // Una copia más nueva sin la clave no borra la organización local.
  const newer = structuredClone(exported);
  const obs = newer.observations.find((o) => o.sync_id === syncId);
  delete obs.org;
  obs.updated_at = '2099-01-01 00:00:00';
  obs.content = 'actualizado';
  importData(target, parseExportData(JSON.stringify(newer)));
  assert.deepEqual({ ...target.db.get('SELECT org, content FROM observations WHERE sync_id = ?', syncId) }, { org: 'acme', content: 'actualizado' });

  // Una que la trae vacía manda.
  obs.org = '';
  obs.updated_at = '2099-02-01 00:00:00';
  importData(target, parseExportData(JSON.stringify(newer)));
  assert.equal(target.db.get('SELECT org FROM observations WHERE sync_id = ?', syncId).org, '');
});

test('aplicar una mutación sin org conserva la local; con org la reemplaza', (t) => {
  const store = openTempStore(t);
  const mutation = (entity, key, payload) => newMutation({ entity, entity_key: key, op: 'upsert', payload: JSON.stringify(payload) });
  const obs = (extra) => mutation('observation', 'obs-1', {
    sync_id: 'obs-1', session_id: 's1', type: 'decision', title: 't', content: 'c', project: 'demo', scope: 'project', revision_count: 1, duplicate_count: 1,
    created_at: '2026-01-01 10:00:00', updated_at: '2026-01-01 10:00:00', ...extra,
  });
  const session = mutation('session', 's1', { id: 's1', project: 'demo', directory: '/tmp/x', started_at: '2026-01-01 10:00:00' });
  applyPulledChunk(store, LOCAL_CHUNK_TARGET_KEY, 'c1', [session, obs({ org: 'acme' })]);
  const org = () => store.db.get("SELECT org FROM observations WHERE sync_id = 'obs-1'").org;
  assert.equal(org(), 'acme');
  applyPulledChunk(store, LOCAL_CHUNK_TARGET_KEY, 'c2', [obs({ content: 'nuevo', updated_at: '2026-01-02 10:00:00' })]);
  assert.equal(org(), 'acme');
  applyPulledChunk(store, LOCAL_CHUNK_TARGET_KEY, 'c3', [obs({ org: 'globex', updated_at: '2026-01-03 10:00:00' })]);
  assert.equal(org(), 'globex');
});

test('el diario de un proyecto inscrito lleva org solo cuando la observación la tiene', (t) => {
  const store = world(t);
  enrollProject(store, 'demo');
  save(store, { org: 'acme' });
  save(store, { title: 'sin', content: 'sin organización' });
  const payloads = store.db.all("SELECT payload FROM sync_mutations WHERE entity = 'observation' ORDER BY seq").map((r) => JSON.parse(r.payload));
  assert.equal(payloads.find((p) => p.title === 'Decisión de caché').org, 'acme');
  assert.equal('org' in payloads.find((p) => p.title === 'sin'), false);
});

test('config.json expone org recortada; un valor que no es texto invalida la configuración', (t) => {
  const dir = realpathSync(tempDir(t));
  const project = join(dir, 'proyecto');
  mkdirSync(join(project, '.odin-memory'), { recursive: true });
  const write = (config) => writeFileSync(join(project, '.odin-memory', 'config.json'), JSON.stringify(config));
  write({ project_name: 'demo', org: '  acme ' });
  assert.equal(detectProjectFull(project, { inspectOnly: true }).org, 'acme');
  write({ project_name: 'demo', org: '   ' });
  assert.equal('org' in detectProjectFull(project, { inspectOnly: true }), false);
  write({ project_name: 'demo', org: 7 });
  const invalid = detectProjectFull(project, { inspectOnly: true });
  assert.match(invalid.error.message, /org must be a string/);
});

test('migrate-copy admite el catálogo anterior a org y rechaza nombres de objeto duplicados', (t) => {
  const root = realpathSync(tempDir(t));
  const prepare = (name, sql) => {
    const source = join(root, name);
    const store = Store.open({ dataDir: source, log: () => {} });
    createSession(store, 's1', 'demo', '/tmp/demo');
    save(store);
    store.close();
    const raw = new DatabaseSync(join(source, 'odin.db'));
    raw.exec(sql);
    raw.close();
    return source;
  };
  const before = prepare('anterior', 'DROP INDEX idx_obs_org; ALTER TABLE observations DROP COLUMN org; DROP TABLE sync_chunk_delete_evidence;');
  const result = migrateCopy(before, join(root, 'copia'), true);
  assert.equal(result.migration_completed, true);
  const copied = Store.open({ dataDir: join(root, 'copia'), log: () => {} });
  try {
    assert.ok(copied.db.all('PRAGMA table_info(observations)').some((c) => c.name === 'org'));
  } finally {
    copied.close();
  }

  // Sin el índice pero con la columna no es ningún catálogo conocido.
  const odd = prepare('raro', 'DROP TABLE sync_chunk_delete_evidence; DROP INDEX idx_obs_org;');
  assert.throws(() => migrateCopy(odd, join(root, 'copia-rara'), true), /unsupported database catalog/);

  const duplicate = prepare('duplicado', "CREATE TRIGGER idx_obs_org AFTER INSERT ON sessions BEGIN SELECT 1; END;");
  assert.throws(() => migrateCopy(duplicate, join(root, 'copia-dup'), true), /duplicate object name/);
});
