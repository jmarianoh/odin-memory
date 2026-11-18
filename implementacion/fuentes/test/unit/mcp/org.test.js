import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from '../../../src/mcp/server.js';
import { TOOL_DEFINITIONS } from '../../../src/mcp/tool-definitions.js';
import { addObservation, createSession } from '../../../src/store/index.js';
import { tempDir as repoTempDir } from '../project/helpers.js';
import { openTempStore } from '../store/helpers.js';

/** Servidor cuyo directorio de trabajo tiene un config.json con (o sin) organización. */
function setup(t, { org, env = {}, config = {} } = {}) {
  const store = openTempStore(t);
  const root = repoTempDir(t);
  const workspace = join(root, 'demo');
  mkdirSync(join(workspace, '.odin-memory'), { recursive: true });
  writeFileSync(join(workspace, '.odin-memory', 'config.json'), JSON.stringify({ project_name: 'demo', ...(org !== undefined && { org }) }));
  const server = createServer(store, config, null, { env, cwd: () => workspace });
  const run = async (name, args = {}) => {
    const res = await server.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
    assert.equal(res.error, undefined, JSON.stringify(res.error));
    const text = res.result.content[0].text;
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      // texto plano
    }
    return { text, json, structured: res.result.structuredContent, isError: res.result.isError === true };
  };
  const orgs = () => store.db.all('SELECT title, org FROM observations ORDER BY id').map((r) => ({ ...r }));
  return { store, run, orgs, workspace };
}

test('las herramientas publican org como cadena opcional', () => {
  for (const name of ['mem_save', 'mem_search', 'mem_list_projects']) {
    const tool = TOOL_DEFINITIONS.find((d) => d.name === name);
    assert.equal(tool.inputSchema.properties.org.type, 'string', name);
    assert.ok(!(tool.inputSchema.required ?? []).includes('org'), name);
  }
  assert.match(TOOL_DEFINITIONS.find((d) => d.name === 'mem_save').inputSchema.properties.org.description, /\.odin-memory\/config\.json/);
  assert.match(TOOL_DEFINITIONS.find((d) => d.name === 'mem_merge_projects').description, /ASCII-space, '-' and '_' separator variants/);
});

test('mem_save toma la org explícita o la hereda del config.json; mem_session_summary la hereda', async (t) => {
  const { run, orgs } = setup(t, { org: ' acme ' });
  assert.equal((await run('mem_save', { title: 'Heredada', content: 'del config', type: 'decision' })).isError, false);
  assert.equal((await run('mem_save', { title: 'Explícita', content: 'por argumento', type: 'decision', org: '  globex ' })).isError, false);
  assert.equal((await run('mem_session_summary', { content: '## Goal\nprobar org' })).isError, false);
  assert.deepEqual(orgs(), [
    { title: 'Heredada', org: 'acme' },
    { title: 'Explícita', org: 'globex' },
    { title: 'Session summary: demo', org: 'acme' },
  ]);
});

test('sin org en config.json ni en la llamada, mem_save no guarda organización', async (t) => {
  const { run, orgs } = setup(t);
  await run('mem_save', { title: 'Libre', content: 'sin organización', type: 'decision' });
  assert.deepEqual(orgs(), [{ title: 'Libre', org: null }]);
});

test('mem_search filtra por org y la incluye en los resultados', async (t) => {
  const { run } = setup(t);
  await run('mem_save', { title: 'Redis acme', content: 'redis en acme', type: 'decision', org: 'acme' });
  await run('mem_save', { title: 'Redis libre', content: 'redis sin organización', type: 'decision' });
  const all = await run('mem_search', { query: 'redis' });
  assert.match(all.json.result, /^Found 2 memories/);
  const scoped = await run('mem_search', { query: 'redis', org: ' acme ' });
  assert.match(scoped.json.result, /^Found 1 memories/);
  assert.deepEqual(scoped.json.results.map((r) => r.org), ['acme']);
  const compact = await run('mem_search', { query: 'redis', response_format: 'compact' });
  const byTitle = Object.fromEntries(compact.json.results.map((r) => [r.title, r]));
  assert.equal(byTitle['Redis acme'].org, 'acme');
  assert.equal('org' in byTitle['Redis libre'], false);
});

test('mem_list_projects filtra por org', async (t) => {
  const { run, store } = setup(t);
  await run('mem_save', { title: 'Uno', content: 'uno', type: 'decision', org: 'acme' });
  createSession(store, 's-otro', 'otro', '/tmp/otro');
  addObservation(store, { session_id: 's-otro', type: 'decision', title: 'Dos', content: 'dos', project: 'otro' });
  assert.equal((await run('mem_list_projects')).json.count, 2);
  const scoped = await run('mem_list_projects', { org: 'acme' });
  assert.deepEqual(scoped.json.projects.map((p) => p.name), ['demo']);
});

test('mem_current_project devuelve la org del config.json, también con proyecto de proceso', async (t) => {
  const plain = setup(t, { org: 'acme' });
  const res = await plain.run('mem_current_project');
  assert.equal(res.json.project, 'demo');
  assert.equal(res.json.org, 'acme');

  const overridden = setup(t, { org: 'acme', config: { defaultProject: 'forzado' } });
  const forced = await overridden.run('mem_current_project');
  assert.equal(forced.json.project, 'forzado');
  assert.equal(forced.json.project_source, 'process_override');
  assert.equal(forced.json.org, 'acme');

  const none = setup(t);
  assert.equal('org' in (await none.run('mem_current_project')).json, false);
});
