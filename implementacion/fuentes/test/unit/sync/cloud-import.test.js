import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Syncer } from '../../../src/sync/index.js';
import { getChunkDeleteEvidence } from '../../../src/store/index.js';
import { newMutation } from '../../../src/store/sync-chunks.js';
import { ChunkNotFoundError } from '../../../src/sync/transport.js';
import { openTempStore } from '../store/helpers.js';

const TARGET = 'cloud:demo';
const SCOPE = 'https://nube.example\ndemo';
const m = (entity, key, op, payload) => newMutation({ entity, entity_key: key, op, payload: JSON.stringify(payload), project: 'demo' });
const session = m('session', 's', 'upsert', { id: 's', project: 'demo', directory: '/d', started_at: '2026-01-01 00:00:00' });
const observation = (id) => m('observation', id, 'upsert', { sync_id: id, session_id: 's', type: 'manual', title: id, content: id, project: 'demo', scope: 'project' });
const removed = (id) => m('observation', id, 'delete', { sync_id: id, session_id: 's', project: 'demo', deleted: true, deleted_at: '2026-01-02 00:00:00', hard_delete: true });
const relation = (id, source, target) => m('relation', id, 'upsert', {
  sync_id: id, source_id: source, target_id: target, relation: 'related', judgment_status: 'judged', project: 'demo', created_at: '2026-01-01 00:00:00', updated_at: '2026-01-01 00:00:00',
});

/** Servidor en memoria que cuenta las descargas de chunks. */
function world(t) {
  const store = openTempStore(t);
  const chunks = new Map();
  const reads = [];
  const transport = {
    evidenceScope: SCOPE,
    readManifest: async () => ({ version: 2, chunks: [...chunks.keys()].map((id) => ({ id })) }),
    readChunk: async (id) => {
      reads.push(id);
      if (!chunks.get(id)) throw new ChunkNotFoundError(id);
      return JSON.stringify({ sessions: null, observations: null, prompts: null, mutations: chunks.get(id) });
    },
  };
  const syncer = new Syncer(store, { transport, project: 'demo', targetKey: TARGET, cloudMode: true, log: () => {} });
  const run = async () => {
    reads.length = 0;
    return { result: await syncer.import(), reads: [...reads] };
  };
  return { store, chunks, run };
}

test('importar de la nube solo descarga los chunks pendientes y recuerda qué borra cada uno', async (t) => {
  const w = world(t);
  w.chunks.set('c1', [session, observation('obs-a'), observation('obs-b')]);
  w.chunks.set('c2', [removed('obs-b')]);
  assert.equal((await w.run()).result.chunks_imported, 2);
  assert.deepEqual([...getChunkDeleteEvidence(w.store, TARGET, SCOPE, 2)], [['c1', []], ['c2', ['obs-b']]]);
  assert.equal(getChunkDeleteEvidence(w.store, TARGET, 'https://otra.example\ndemo', 2).size, 0);

  // obs-b ya no está en la base: la evidencia guardada basta para saber que no volverá.
  w.chunks.set('c3', [observation('obs-c'), relation('rel-1', 'obs-a', 'obs-b'), relation('rel-2', 'obs-a', 'obs-c')]);
  const { result, reads } = await w.run();
  assert.deepEqual(reads, ['c3']);
  assert.deepEqual(result.skipped_relations, ['relation rel-1 obs-a->obs-b: referenced observation missing permanently']);
  assert.deepEqual(w.store.db.all('SELECT sync_id FROM memory_relations').map((r) => r.sync_id), ['rel-2']);
  assert.equal(result.relations_deferred, 1, 'la relación apartada queda en la cola de diferidos');
});

test('sin evidencia utilizable se vuelve a leer el chunk y se guarda; si no se puede leer, la relación solo se difiere', async (t) => {
  const w = world(t);
  w.chunks.set('c1', [session, observation('obs-a'), observation('obs-b')]);
  w.chunks.set('c2', [removed('obs-b')]);
  await w.run();
  w.store.db.run("UPDATE sync_chunk_delete_evidence SET deleted_ids = 'dañado' WHERE chunk_id = 'c2'");
  w.chunks.set('c3', [relation('rel-1', 'obs-a', 'obs-b')]);
  const second = await w.run();
  assert.deepEqual(second.reads, ['c3', 'c2']);
  assert.equal(second.result.skipped_relations.length, 1);
  assert.deepEqual(getChunkDeleteEvidence(w.store, TARGET, SCOPE, 2).get('c2'), ['obs-b']);

  w.store.db.run('DELETE FROM sync_chunk_delete_evidence');
  w.chunks.set('c2', null);
  w.chunks.set('c4', [relation('rel-2', 'obs-a', 'obs-b')]);
  assert.equal((await w.run()).result.skipped_relations, undefined);
});

test('un chunk pendiente que falta en la nube detiene la importación', async (t) => {
  const w = world(t);
  w.chunks.set('c1', null);
  await assert.rejects(w.run(), { message: 'read chunk c1: manifest references missing remote chunk' });
});
