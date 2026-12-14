import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Runner } from '../../src/diagnostic/index.js';
import { createServer } from '../../src/mcp/server.js';
import { repairSyncMutationRequiredFields } from '../../src/store/journal-repair.js';
import {
  addObservation, addPrompt, createSession, deleteObservation, enrollProject, ensureEnrolledProjectSyncMutations, findCandidates, getObservation, getSession, judgeRelation, mergeExplicitProjectVariants, saveRelation,
  scanProject, searchObservationPreviews, searchObservations, searchPrompts,
} from '../../src/store/index.js';
import { applyPulledMutation } from '../../src/store/sync-apply.js';
import { Syncer } from '../../src/sync/index.js';
import { initRepo } from './project/helpers.js';
import { httpWorld } from './server/helpers.js';
import { openTempStore, tempDir } from './store/helpers.js';

// Correcciones de la entrega 0.33.0, agrupadas por la garantía que protegen.

function seeded(t) {
  const store = openTempStore(t);
  createSession(store, 's1', 'demo', '/work/demo');
  const add = (title, content = 'contenido', extra = {}) => {
    const { id } = addObservation(store, { session_id: 's1', type: 'decision', title, content, project: 'demo', ...extra });
    return getObservation(store, id);
  };
  return { store, add };
}

test('una copia local antigua no recupera una nota borrada; una posterior al borrado sí', (t) => {
  const { store, add } = seeded(t);
  const obs = add('Nota');
  deleteObservation(store, obs.id);
  store.db.run('DELETE FROM sync_delete_tombstones'); // sin lápida, decide la fecha de borrado de la propia fila
  store.db.run("UPDATE observations SET deleted_at = '2026-05-01 10:00:00' WHERE id = ?", obs.id);
  const upsert = (updated) => store.db.writeTransaction((db) => applyPulledMutation(db, {
    entity: 'observation', entity_key: obs.sync_id, op: 'upsert', target_key: 'local', project: 'demo',
    payload: JSON.stringify({ sync_id: obs.sync_id, session_id: 's1', type: 'decision', title: 'Copia', content: 'c', project: 'demo', scope: 'project', updated_at: updated }),
  }));
  const deleted = () => store.db.get('SELECT deleted_at FROM observations WHERE id = ?', obs.id).deleted_at;
  for (const stale of ['2026-04-01 10:00:00', '2026-05-01 10:00:00', 'ilegible']) {
    upsert(stale);
    assert.equal(deleted(), '2026-05-01 10:00:00', stale);
  }
  upsert('2026-06-01 10:00:00');
  assert.equal(deleted(), null);
});

test('una edición local anterior al último chunk ajeno no se pierde al exportar', async (t) => {
  const { store, add } = seeded(t);
  const obs = add('Nota', 'uno');
  const syncer = Syncer.local(store, join(tempDir(t), '.odin-memory'), 'demo', { log: () => {} });
  await syncer.export('ana', 'demo');
  // Edición local fechada entre la versión exportada y el último chunk.
  store.db.run("UPDATE observations SET created_at = '2026-01-01 10:00:00', updated_at = '2026-01-01 10:00:00' WHERE id = ?", obs.id);
  assert.equal((await syncer.export('ana', 'demo')).is_empty ?? true, true);
  const manifest = await syncer.transport.readManifest();
  manifest.chunks.at(-1).created_at = '2099-01-01T00:00:00Z';
  await syncer.transport.writeManifest(manifest);
  store.db.run("UPDATE observations SET content = 'dos', updated_at = '2098-01-01 10:00:00' WHERE id = ?", obs.id);
  assert.equal((await syncer.export('ana', 'demo')).observations_exported, 1);
});

test('los bloques privados no llegan a una relación juzgada ni a su mutación', (t) => {
  const { store, add } = seeded(t);
  enrollProject(store, 'demo');
  const [a, b] = [add('Una'), add('Dos', 'otro')];
  const relation = saveRelation(store, { sync_id: 'rel-1', source_id: a.sync_id, target_id: b.sync_id });
  const judged = judgeRelation(store, { judgment_id: relation.sync_id, relation: 'related', reason: 'porque <private>clave</private> sí', evidence: '<PRIVATE>token</PRIVATE>' });
  assert.equal(judged.reason, 'porque [REDACTED] sí');
  assert.equal(judged.evidence, '[REDACTED]');
  const { payload } = store.db.get("SELECT payload FROM sync_mutations WHERE entity = 'relation' ORDER BY seq DESC LIMIT 1");
  assert.doesNotMatch(payload, /clave|token/);
});

test('las consultas demasiado grandes se rechazan con su código en todas las búsquedas', async (t) => {
  const { store, add } = seeded(t);
  const big = 'a'.repeat(65_537);
  const bytes = { code: 'fts_query_too_large', message: 'fts query too large: got 65537 bytes; maximum is 65536 bytes; shorten the query and retry' };
  const many = Array.from({ length: 769 }, () => 'ab').join(' ');
  const terms = { code: 'fts_query_too_large', message: 'fts query too large: got 769 terms; maximum is 768 terms for short-term search; shorten the query and retry' };
  for (const search of [searchObservations, searchObservationPreviews, searchPrompts]) {
    assert.throws(() => search(store, big), bytes, search.name);
    assert.throws(() => search(store, many), terms, search.name);
    assert.deepEqual(search(store, many.slice(3)), [], 'en el límite se acepta');
  }
  assert.throws(() => findCandidates(store, add('Nota').id, { query: big }), bytes);

  const w = await httpWorld(t);
  for (const path of ['/search?project=mi-repo&', '/search?project=mi-repo&response_format=compact&', '/prompts/search?project=mi-repo&']) {
    createSession(w.store, 's1', 'mi-repo', w.repo);
    const res = await w.call('GET', `${path}q=${encodeURIComponent(many)}`);
    assert.equal(res.status, 400, path);
    assert.match(res.text, /fts query too large: got 769 terms/);
  }
});

test('mem_save_prompt usa el directorio de la llamada solo para esa llamada', async (t) => {
  const store = openTempStore(t);
  const root = tempDir(t);
  const here = initRepo(join(root, 'aqui'));
  const there = initRepo(join(root, 'alla'));
  writeFileSync(join(root, 'archivo'), '');
  const call = async (server, args) => {
    const res = await server.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'mem_save_prompt', arguments: { content: 'hola', ...args } } });
    const text = res.result.content[0].text;
    return res.result.isError ? text : JSON.parse(text);
  };
  const server = createServer(store, {}, null, { env: {}, cwd: () => here });
  assert.equal((await call(server, { directory: there, cwd: here })).project, 'alla', '`directory` manda sobre `cwd`');
  assert.equal(getSession(store, 'manual-save-alla').directory, there);
  assert.equal((await call(server, { directory: ' ', cwd: there })).project, 'alla');
  assert.equal((await call(server, {})).project, 'aqui', 'la siguiente llamada vuelve al directorio del proceso');

  createSession(store, 'propia', 'aqui', here);
  assert.equal((await call(server, { session_id: 'propia', directory: there })).project, 'aqui', 'la sesión explícita conserva su proyecto');
  const fixed = createServer(store, { defaultProject: 'fijo' }, null, { env: {}, cwd: () => here });
  assert.equal((await call(fixed, { directory: there })).project, 'fijo', 'y el proyecto del proceso también');

  assert.equal(await call(server, { directory: 3 }), 'Invalid workspace directory: directory must be a string');
  assert.equal(await call(server, { cwd: 'relativo' }), 'Invalid workspace directory: cwd must be an absolute directory');
  assert.equal(await call(server, { directory: join(root, 'archivo') }), 'Invalid workspace directory: directory must name a directory');
  assert.equal(await call(server, { directory: join(root, 'nada') }), `Invalid workspace directory: directory is unavailable: stat ${join(root, 'nada')}: no such file or directory`);
});

const insertMutation = (store, project, payload, key = 'manual-save') => {
  store.db.run("INSERT INTO sync_mutations (target_key, entity, entity_key, op, payload, source, project) VALUES ('cloud', 'session', ?, 'upsert', ?, 'local', ?)", key, payload, project);
};
const COMPLETE = '{"id":"manual-save","project":"demo","directory":"/synthetic","started_at":"2026-01-01 00:00:00","ownership_mode":""}';
const CHECK = 'sync_mutation_required_fields';

test('doctor detecta el proyecto vacío o con espacios del diario solo si se usa la nube', (t) => {
  for (const [project, cloud, invalid] of [['', true, true], [' ', true, true], [' demo ', true, true], ['', false, false], ['demo', true, false]]) {
    const store = openTempStore(t);
    if (cloud) enrollProject(store, 'demo');
    insertMutation(store, project, COMPLETE);
    const check = new Runner().runOne({ store, project: '' }, CHECK).checks[0];
    const label = JSON.stringify([project, cloud]);
    assert.equal(check.result, invalid ? 'blocked' : 'ok', label);
    if (!invalid) continue;
    assert.equal(check.findings.length, 1, `${label}: no se repite como proyecto sin inscribir`);
    assert.equal(check.findings[0].reason_code, 'sync_mutation_project_invalid');
    assert.equal(repairSyncMutationRequiredFields(store, '', 'apply').quarantine.actions.length, 1, 'sin sesión local no hay de dónde reponerlo');
  }
  const store = openTempStore(t);
  enrollProject(store, 'demo');
  insertMutation(store, ' demo ', COMPLETE);
  const [finding] = new Runner().runOne({ store, project: 'demo' }, CHECK).checks[0].findings;
  assert.equal(finding.reason_code, 'sync_mutation_project_invalid', 'acotado a `demo` también lo ve');
  assert.doesNotMatch(finding.safe_next_step, /--project/);
});

test('la reparación repone el proyecto de una sesión pendiente desde la sesión local', (t) => {
  const store = openTempStore(t);
  createSession(store, 'manual-save', 'demo', '/synthetic');
  store.db.run('DELETE FROM sync_mutations');
  insertMutation(store, '', COMPLETE);
  assert.deepEqual(repairSyncMutationRequiredFields(store, '', 'apply').project_repairs, [], 'sin nube no actúa');
  enrollProject(store, 'demo');
  store.db.run('DELETE FROM sync_mutations');
  insertMutation(store, '', COMPLETE);
  const row = () => ({ ...store.db.get('SELECT project, payload, disposition, acked_at FROM sync_mutations') });
  assert.equal(repairSyncMutationRequiredFields(store, '', 'dry_run').project_repairs.length, 1);
  assert.equal(row().project, '', 'el simulacro no escribe');
  assert.deepEqual(repairSyncMutationRequiredFields(store, 'otro', 'apply').project_repairs, []);
  const applied = repairSyncMutationRequiredFields(store, 'demo', 'apply');
  assert.deepEqual(applied.project_repairs.map((a) => [a.project, a.entity_key]), [['demo', 'manual-save']]);
  assert.equal(applied.quarantine.applied, true);
  assert.deepEqual(row(), { project: 'demo', payload: COMPLETE, disposition: 'pending', acked_at: null });
  assert.deepEqual(repairSyncMutationRequiredFields(store, '', 'apply').project_repairs, [], 'repetir no hace nada');
});

test('la fusión explícita admite variantes con espacios', (t) => {
  const store = openTempStore(t);
  createSession(store, 's1', 'mi app', '/x');
  addPrompt(store, { session_id: 's1', content: 'hola', project: 'mi app' });
  assert.deepEqual(mergeExplicitProjectVariants(store, ['mi app'], 'mi-app').sources_merged, ['mi app']);
});

test('un par semántico cuyo contenido no se puede leer se omite', async (t) => {
  const { store, add } = seeded(t);
  add('Redis como caché distribuida');
  const gone = add('Redis como caché compartida', 'otro');
  const compared = [];
  const runner = { compare: async (prompt) => { compared.push(prompt); return { relation: 'related', confidence: 1 }; } };
  const scan = () => scanProject(store, { project: 'demo', semantic: true, runner, build_prompt: (a, b) => `${a.sync_id}|${b.sync_id}` });
  await scan();
  assert.equal(compared.length, 1);
  compared.length = 0;
  store.db.run('DELETE FROM memory_relations');
  store.db.run("UPDATE observations SET sync_id = NULL WHERE id = ?", gone.id);
  await scan();
  assert.deepEqual(compared, []);
});

test('los mensajes que inyecta el entorno del agente no se capturan como prompts', async (t) => {
  const w = await httpWorld(t);
  const decide = async (content) => (await w.call('POST', '/prompts/capture-decision', { source: 'copilot', cwd: w.repo, content })).json.decision;
  for (const content of ['', '<task-notification>x', '<agent-message from="a">', ' <system-reminder>x', '<ci-monitor-event>x']) assert.equal(await decide(content), 'skip', content);
  assert.equal(await decide('arregla <system-reminder>'), 'capture');
});

test('/health responde con una base vacía y falla si falta una tabla', async (t) => {
  const w = await httpWorld(t);
  assert.equal((await w.call('GET', '/health')).status, 200);
  w.store.db.exec('ALTER TABLE user_prompts RENAME TO otra');
  const res = await w.call('GET', '/health');
  assert.equal(res.status, 500);
  assert.match(res.text, /health check failed/);
  w.store.db.exec('ALTER TABLE otra RENAME TO user_prompts');
});

test('las sesiones de un proyecto sin directorio viajan; las compartidas sin directorio no', (t) => {
  const store = openTempStore(t);
  createSession(store, 'propia', 'demo', '', 'project_owned');
  createSession(store, 'compartida', 'demo', '', 'shared');
  enrollProject(store, 'demo');
  const queued = () => store.db.all("SELECT entity_key FROM sync_mutations WHERE entity = 'session' AND op = 'upsert'").map((r) => r.entity_key);
  assert.deepEqual(queued(), ['propia'], 'al inscribir el proyecto');
  createSession(store, 'propia-2', 'demo', '', 'project_owned');
  createSession(store, 'compartida-2', 'demo', '', 'shared');
  assert.deepEqual(queued(), ['propia', 'propia-2'], 'y al crear la sesión');
});

test('un borrado ya confirmado no se vuelve a encolar al reparar el diario', (t) => {
  const { store, add } = seeded(t);
  enrollProject(store, 'demo');
  const obs = add('Nota');
  deleteObservation(store, obs.id, { hardDelete: true });
  store.db.run("UPDATE sync_mutations SET acked_at = datetime('now')");
  const deletes = () => Number(store.db.get("SELECT COUNT(*) AS n FROM sync_mutations WHERE op = 'delete'").n);
  const before = deletes();
  assert.equal(before, 1);
  ensureEnrolledProjectSyncMutations(store);
  assert.equal(deletes(), before);
});
