import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { Syncer, manifestToJson } from '../../../src/sync/index.js';
import { exportedObservationTime, filterObservationsForExport } from '../../../src/sync/syncer.js';
import { addObservation, createSession, getObservation } from '../../../src/store/index.js';
import { openTempStore } from '../store/helpers.js';

function root(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'odin-edit-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('exportedObservationTime lee RFC 3339 y el formato de SQLite; lo ilegible es vacío', () => {
  assert.equal(exportedObservationTime('2025-01-01 00:00:00'), '2025-01-01 00:00:00.000000000');
  assert.equal(exportedObservationTime(' 2025-01-02 00:00:00.1 '), '2025-01-02 00:00:00.100000000');
  assert.equal(exportedObservationTime('2025-01-01T01:00:00+01:00'), '2025-01-01 00:00:00.000000000');
  assert.equal(exportedObservationTime('2025-01-02T00:00:00.5Z'), '2025-01-02 00:00:00.500000000');
  for (const bad of ['', 'zzzz', '2025-13-01 00:00:00', '2025-02-30 00:00:00', null, undefined, 7]) assert.equal(exportedObservationTime(bad), '', String(bad));
});

test('filterObservationsForExport compara con la versión exportada de cada observación', () => {
  const obs = (id, created, updated) => ({ sync_id: id, created_at: created, updated_at: updated, session_id: 's' });
  const list = [
    obs('superada', '2025-01-01 00:00:00', '2025-01-02 00:00:00'),
    obs('igual', '2025-01-01 00:00:00', '2025-01-02 00:00:00'),
    obs('sin-version', '2025-01-01 00:00:00', '2025-01-01 00:00:00'),
    obs('lapida-antigua', '2025-01-01 00:00:00', '2025-01-01 00:00:00'),
    obs('nueva', '2025-01-01 00:00:00', '2025-01-01 00:00:00'),
  ];
  const historical = new Set(['superada', 'igual', 'sin-version', 'lapida-antigua']);
  const updates = new Map([
    ['superada', '2025-01-01 00:00:00.000000000'],
    ['igual', '2025-01-02 00:00:00.000000000'],
    ['lapida-antigua', ''],
  ]);
  // El corte global es posterior a todo: solo cuentan las versiones por observación.
  assert.deepEqual(
    filterObservationsForExport(list, historical, '2025-06-01T00:00:00Z', updates).map((o) => o.sync_id),
    ['superada', 'sin-version', 'nueva'],
  );
});

const CASES = [
  ['revisión SQLite superada', ['2025-01-01 00:00:00'], '2025-01-02 00:00:00', true, ''],
  ['revisión RFC 3339 superada', ['2025-01-01T01:00:00+01:00'], '2025-01-02 00:00:00', true, ''],
  ['edición fraccionaria', ['2025-01-02 00:00:00.100'], '2025-01-02 00:00:00.200', true, ''],
  ['misma versión', ['2025-01-02T00:00:00Z'], '2025-01-02 00:00:00', false, ''],
  ['instantánea vieja tras otra nueva', ['2025-01-03 00:00:00', '2025-01-01 00:00:00'], '2025-01-02 00:00:00', false, ''],
  ['una identidad antigua no oculta una edición', [''], '2025-01-02 00:00:00', true, ''],
  ['versión ilegible usa la marca global', ['zzzz'], '2025-07-02 00:00:00', true, ''],
  ['actualización ilegible con creación legible', ['zzzz'], '2025-01-02 00:00:00', true, '2025-01-01 00:00:00'],
  ['sin actualización y con creación legible', [''], '2025-01-02 00:00:00', true, '2025-01-01 00:00:00'],
];

for (const [name, history, current, wantExport, created] of CASES) {
  for (const asMutations of [false, true]) {
    test(`la exportación compara versiones: ${name} (mutaciones=${asMutations})`, async (t) => {
      const store = openTempStore(t);
      createSession(store, 'version-host', 'demo', '/synthetic/demo');
      const { id } = addObservation(store, { session_id: 'version-host', project: 'demo', type: 'decision', title: 'Version', content: 'current' });
      store.db.exec("UPDATE sessions SET started_at = '2025-01-01 00:00:00'");
      store.db.run("UPDATE observations SET created_at = '2025-01-01 00:00:00', updated_at = ? WHERE id = ?", current, id);
      const obs = getObservation(store, id);
      const dir = join(root(t), '.odin-memory');
      mkdirSync(join(dir, 'chunks'), { recursive: true });
      const manifest = { version: 1, chunks: [] };
      for (const [i, stamp] of history.entries()) {
        const snapshot = { ...obs, created_at: created, updated_at: stamp };
        const chunk = asMutations
          ? { mutations: [{ entity: 'observation', entity_key: obs.sync_id, op: 'upsert', payload: JSON.stringify(snapshot) }] }
          : { observations: [snapshot] };
        const key = `version-${i}`;
        writeFileSync(join(dir, 'chunks', `${key}.jsonl.gz`), gzipSync(JSON.stringify(chunk)));
        manifest.chunks.push({ id: key, created_by: 'x', created_at: '2025-06-01T00:00:00Z', sessions: 0, memories: 0, prompts: 0 });
      }
      writeFileSync(join(dir, 'manifest.json'), manifestToJson(manifest));
      const result = await Syncer.local(store, dir, 'demo').export('A', 'demo');
      assert.equal(!result.is_empty, wantExport, JSON.stringify(result));
    });
  }
}

test('una edición local no se pierde tras un chunk remoto sin relación con ella', async (t) => {
  const dir = join(root(t), '.odin-memory');
  const a = openTempStore(t);
  const b = openTempStore(t);
  const sa = Syncer.local(a, dir, 'demo');
  const sb = Syncer.local(b, dir, 'demo');
  createSession(a, 'a', 'demo', '/synthetic/demo');
  const params = { session_id: 'a', project: 'demo', scope: 'project', type: 'decision', title: 'Deploy target', content: 'original', topic_key: 'demo/deploy' };
  const { id } = addObservation(a, params);
  a.db.run("UPDATE observations SET created_at = '2025-01-01 00:00:00', updated_at = '2025-01-01 00:00:00' WHERE id = ?", id);
  await sa.export('A', 'demo');
  await sb.import();

  addObservation(a, { ...params, content: 'corrected' });
  a.db.run("UPDATE observations SET updated_at = '2025-01-02 00:00:00' WHERE id = ?", id);
  createSession(b, 'b', 'demo', '/synthetic/demo');
  addObservation(b, { session_id: 'b', project: 'demo', scope: 'project', type: 'decision', title: 'Unrelated', content: 'other' });
  await sb.export('B', 'demo');
  await sa.import();

  const result = await sa.export('A', 'demo');
  assert.equal(result.is_empty, false, 'la revisión local se perdió tras la marca del chunk remoto');
  await sb.import();
  const syncId = getObservation(a, id).sync_id;
  const remote = b.db.get('SELECT content, revision_count FROM observations WHERE sync_id = ?', syncId);
  assert.deepEqual({ ...remote }, { content: 'corrected', revision_count: 2 });
  const again = await sa.export('A', 'demo');
  assert.equal(again.is_empty, true, 'una edición ya exportada no vuelve a exportarse');
});
