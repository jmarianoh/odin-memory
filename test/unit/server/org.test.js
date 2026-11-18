import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { addObservation, createSession } from '../../../src/store/index.js';
import { httpWorld } from './helpers.js';

function seedOrgs(world) {
  createSession(world.store, 's1', 'demo', '/tmp/demo');
  createSession(world.store, 's2', 'otro', '/tmp/otro');
  addObservation(world.store, { session_id: 's1', type: 'decision', title: 'Redis acme', content: 'redis en acme', project: 'demo', org: 'acme' });
  addObservation(world.store, { session_id: 's1', type: 'decision', title: 'Redis libre', content: 'redis sin organización', project: 'demo' });
  addObservation(world.store, { session_id: 's2', type: 'decision', title: 'Redis otro', content: 'redis en otro', project: 'otro' });
}

test('GET /search filtra por org recortada', async (t) => {
  const w = await httpWorld(t);
  seedOrgs(w);
  const all = await w.call('GET', '/search?q=redis&project=demo');
  assert.equal(all.json.length, 2);
  const scoped = await w.call('GET', `/search?q=redis&project=demo&org=${encodeURIComponent(' acme ')}`);
  assert.deepEqual(scoped.json.map((r) => [r.title, r.org]), [['Redis acme', 'acme']]);
  const compact = await w.call('GET', '/search?q=redis&project=demo&org=acme&response_format=compact');
  assert.deepEqual(compact.json.results.map((r) => r.org), ['acme']);
});

test('GET /projects filtra por org', async (t) => {
  const w = await httpWorld(t);
  seedOrgs(w);
  assert.equal((await w.call('GET', '/projects')).json.count, 2);
  const scoped = await w.call('GET', '/projects?org=acme');
  assert.deepEqual(scoped.json.projects.map((p) => [p.name, p.observation_count]), [['demo', 1]]);
});

test('GET /project/current devuelve la org del config.json, también con proyecto de proceso', async (t) => {
  const w = await httpWorld(t, { env: { ODIN_PROJECT: 'forzado' } });
  createSession(w.store, 'sf', 'forzado', '/tmp/forzado');
  addObservation(w.store, { session_id: 'sf', type: 'decision', title: 'f', content: 'f', project: 'forzado' });
  const dir = join(w.root, 'con-org');
  mkdirSync(join(dir, '.odin-memory'), { recursive: true });
  writeFileSync(join(dir, '.odin-memory', 'config.json'), JSON.stringify({ project_name: 'demo', org: ' acme ' }));
  const forced = await w.call('GET', `/project/current?cwd=${encodeURIComponent(dir)}`);
  assert.equal(forced.status, 200);
  assert.equal(forced.json.project, 'forzado');
  assert.equal(forced.json.project_source, 'process_override');
  assert.equal(forced.json.org, 'acme');

  const plain = await httpWorld(t);
  const own = join(plain.root, 'con-org');
  mkdirSync(join(own, '.odin-memory'), { recursive: true });
  writeFileSync(join(own, '.odin-memory', 'config.json'), JSON.stringify({ project_name: 'demo', org: 'acme' }));
  const detected = await plain.call('GET', `/project/current?cwd=${encodeURIComponent(own)}`);
  assert.equal(detected.json.project, 'demo');
  assert.equal(detected.json.org, 'acme');
  const none = await plain.call('GET', '/project/current');
  assert.equal('org' in none.json, false);
});
