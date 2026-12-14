import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from '../../src/mcp/server.js';
import { detectProjectFull } from '../../src/project/detect.js';
import {
  addObservation, createSession, exportData, exportToJsonValue, getObservation, importData, listProjectsWithStats, parseExportData, searchObservations, startSession,
} from '../../src/store/index.js';
import { applyPulledMutation } from '../../src/store/sync-apply.js';
import { cliWorld } from './cli/helpers.js';
import { initRepo, tempDir, write } from './project/helpers.js';
import { httpWorld } from './server/helpers.js';
import { openTempStore } from './store/helpers.js';

const config = (dir, value) => write(join(dir, '.odin-memory', 'config.json'), JSON.stringify(value));

function seeded(t) {
  const store = openTempStore(t);
  createSession(store, 's', 'demo', '/d');
  const add = (p) => addObservation(store, { session_id: 's', type: 'manual', project: 'demo', title: 'Nota', content: 'contenido', ...p }).id;
  return { store, add };
}

test('org separa la deduplicación y las revisiones por topic_key, y filtra la búsqueda', (t) => {
  const { store, add } = seeded(t);
  const acme = add({ org: 'acme' });
  const none = add({});
  assert.notEqual(acme, none, 'el mismo contenido en otra organización no es un duplicado');
  assert.equal(add({ org: 'acme' }), acme);
  assert.equal(getObservation(store, acme).org, 'acme');
  assert.equal(getObservation(store, none).org, null);

  const a = add({ title: 'T', content: 'uno', topic_key: 'area/tema', org: 'acme' });
  const b = add({ title: 'T', content: 'dos', topic_key: 'area/tema', org: 'otra' });
  assert.notEqual(a, b);
  assert.equal(add({ title: 'T', content: 'tres', topic_key: 'area/tema', org: 'acme' }), a);

  const ids = (query, opts) => searchObservations(store, query, opts).map((r) => r.id).sort();
  assert.deepEqual(ids('contenido', { org: 'acme' }), [acme]); // FTS
  assert.deepEqual(ids('no', { org: 'acme' }), [acme]); // LIKE
  assert.deepEqual(ids('area/tema', { org: 'otra' }), [b]); // topic_key directo
  assert.deepEqual(ids('contenido'), [acme, none]);
});

test('listProjectsWithStats con org solo devuelve proyectos con observaciones de esa organización', (t) => {
  const { store, add } = seeded(t);
  add({ org: 'acme' });
  add({ title: 'Otra' });
  createSession(store, 's2', 'vacio', '/v');
  assert.deepEqual(listProjectsWithStats(store, 'acme').map((p) => [p.name, p.observation_count, p.session_count]), [['demo', 1, 1]]);
  assert.deepEqual(listProjectsWithStats(store, 'nadie'), []);
  assert.deepEqual(listProjectsWithStats(store).map((p) => p.name).sort(), ['demo', 'vacio']);
});

test('una copia o una mutación anteriores al campo org conservan el valor local', (t) => {
  const { store, add } = seeded(t);
  const id = add({ org: 'acme' });
  const obs = getObservation(store, id);
  const data = JSON.parse(JSON.stringify(exportToJsonValue(exportData(store))));
  assert.equal(data.observations[0].org, 'acme');
  delete data.observations[0].org;
  data.observations[0].updated_at = '2099-01-01 00:00:00';
  assert.equal(importData(store, parseExportData(JSON.stringify(data))).observations_updated, 1);
  assert.equal(getObservation(store, id).org, 'acme');

  const pull = (seq, extra) => applyPulledMutation(store.db, {
    seq, entity: 'observation', entity_key: obs.sync_id, op: 'upsert', project: 'demo',
    payload: JSON.stringify({ sync_id: obs.sync_id, session_id: 's', type: 'manual', title: 'Nota', content: `c${seq}`, project: 'demo', scope: 'project', ...extra }),
  });
  pull(1, {});
  assert.equal(getObservation(store, id).org, 'acme');
  pull(2, { org: 'nueva' });
  assert.equal(getObservation(store, id).org, 'nueva');

  // Una base vacía recibe la organización de la copia.
  data.observations[0].org = 'acme';
  const other = openTempStore(t);
  importData(other, parseExportData(JSON.stringify(data)));
  assert.equal(searchObservations(other, 'contenido', { org: 'acme' }).length, 1);
});

test('la detección lee org de la configuración del proyecto', (t) => {
  const dir = tempDir(t);
  config(dir, { project_name: 'demo', org: '  acme ' });
  assert.equal(detectProjectFull(dir).org, 'acme');
  config(dir, { project_name: 'demo' });
  assert.equal('org' in detectProjectFull(dir), false);
  config(dir, { project_name: 'demo', org: 3 });
  assert.match(detectProjectFull(dir).error.message, /org must be a string/);
});

test('CLI: save hereda o fija org, search y projects list filtran', async (t) => {
  const w = cliWorld(t);
  config(w.repoDir, { project_name: 'mi-repo', org: 'acme' });
  await w.odin(['save', 'Heredada', 'nota uno']);
  await w.odin(['save', 'Explicita', 'nota dos', '--org', 'otra']);
  const r = await w.odin(['search', 'nota', '--org', 'acme']);
  assert.match(r.out, /^Found 1 memories:/);
  assert.match(r.out, /Heredada[\s\S]* \| scope: project \| org: acme\n/);
  assert.match((await w.odin(['projects', 'list', '--org', 'otra'])).out, /^Projects \(1\) — org: otra\n {2}mi-repo +1 obs/);
  for (const args of [['search', 'x', '--org'], ['search', 'x', '--org', '--all'], ['projects', 'list', '--org']]) {
    assert.deepEqual(await w.odin(args), { code: 1, out: '', err: 'error: --org requires a value\n' });
  }
});

test('MCP: mem_save y mem_session_summary heredan org; mem_search, mem_list_projects y mem_current_project la usan', async (t) => {
  const store = openTempStore(t);
  const cwd = initRepo(join(tempDir(t), 'mi-repo'));
  config(cwd, { project_name: 'mi-repo', org: 'acme' });
  const call = (server) => async (name, args = {}) => {
    const res = await server.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
    return JSON.parse(res.result.content[0].text);
  };
  const run = call(createServer(store, {}, null, { env: {}, cwd: () => cwd }));
  await run('mem_save', { title: 'A', content: 'nota heredada' });
  await run('mem_save', { title: 'B', content: 'nota explicita', org: ' otra ' });
  await run('mem_session_summary', { content: '## Goal\nnota resumen' });
  const found = await run('mem_search', { query: 'nota', org: 'acme' });
  assert.deepEqual(found.results.map((r) => r.org), ['acme', 'acme']);
  const compact = await run('mem_search', { query: 'nota', org: 'otra', response_format: 'compact' });
  assert.deepEqual(compact.results.map((r) => r.title), ['B']);
  assert.equal((await run('mem_list_projects', { org: 'otra' })).projects[0].observation_count, 1);
  assert.equal((await run('mem_current_project')).org, 'acme');

  const bare = initRepo(join(tempDir(t), 'sin-vinculo'));
  const fixed = call(createServer(store, { defaultProject: 'fijo' }, null, { env: {}, cwd: () => cwd }));
  const current = await fixed('mem_current_project');
  assert.deepEqual([current.project, current.org], ['fijo', 'acme']);
  assert.equal('org' in await fixed('mem_current_project', { directory: bare }), false);
  assert.equal(existsSync(join(bare, '.git', 'odin-memory')), false, 'consultar org no crea el vínculo');
});

test('HTTP: POST /observations, GET /search, /projects y /project/current', async (t) => {
  const w = await httpWorld(t);
  mkdirSync(join(w.repo, '.odin-memory'));
  writeFileSync(join(w.repo, '.odin-memory', 'config.json'), JSON.stringify({ project_name: 'mi-repo', org: 'acme' }));
  startSession(w.store, 's', 'mi-repo', w.repo);
  for (const org of ['acme', 'otra']) {
    const r = await w.call('POST', '/observations', { session_id: 's', type: 'manual', title: org, content: `nota ${org}`, project: 'mi-repo', org });
    assert.equal(r.status, 201);
  }
  const found = await w.call('GET', '/search?q=nota&project=mi-repo&org=%20acme%20');
  assert.deepEqual(found.json.map((r) => r.org), ['acme']);
  assert.equal((await w.call('GET', '/projects?org=otra')).json.projects[0].observation_count, 1);
  assert.equal((await w.call('GET', `/project/current?cwd=${encodeURIComponent(w.repo)}`)).json.org, 'acme');
});
