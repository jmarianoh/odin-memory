import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cliWorld } from './helpers.js';

const orgRows = (w) => {
  const store = w.store();
  const rows = store.db.all('SELECT title, org FROM observations ORDER BY id').map((r) => ({ ...r }));
  store.close();
  return rows;
};

test('save --org guarda la organización recortada y, sin ella, la hereda de config.json', async (t) => {
  const w = cliWorld(t);
  assert.equal((await w.odin(['save', 'Explícita', 'con org', '--org', '  acme  '])).code, 0);
  assert.equal((await w.odin(['save', 'Sin org', 'nada'])).code, 0);
  mkdirSync(join(w.repoDir, '.odin-memory'));
  writeFileSync(join(w.repoDir, '.odin-memory', 'config.json'), JSON.stringify({ project_name: 'mi-repo', org: ' globex ' }));
  assert.equal((await w.odin(['save', 'Heredada', 'del config'])).code, 0);
  assert.equal((await w.odin(['save', 'Gana el flag', 'flag', '--org', 'acme'])).code, 0);
  assert.deepEqual(orgRows(w), [
    { title: 'Explícita', org: 'acme' },
    { title: 'Sin org', org: null },
    { title: 'Heredada', org: 'globex' },
    { title: 'Gana el flag', org: 'acme' },
  ]);
});

test('search --org filtra, muestra la organización y exige un valor', async (t) => {
  const w = cliWorld(t);
  await w.odin(['save', 'Redis acme', 'redis en acme', '--org', 'acme']);
  await w.odin(['save', 'Redis libre', 'redis sin organización']);
  const all = await w.odin(['search', 'redis']);
  assert.match(all.out, /^Found 2 memories:/);
  assert.match(all.out, /\| scope: project \| org: acme\n/);
  const scoped = await w.odin(['search', 'redis', '--org', ' acme ']);
  assert.match(scoped.out, /^Found 1 memories:\n\n\[1\] #\d+ \(manual\) — Redis acme\n/);
  const missing = await w.odin(['search', 'redis', '--org']);
  assert.equal(missing.code, 1);
  assert.equal(missing.err, 'error: --org requires a value\n');
  const flagged = await w.odin(['search', 'redis', '--org', '--limit', '1']);
  assert.equal(flagged.code, 1);
});

test('projects list --org limita la lista y lo indica en la cabecera', async (t) => {
  const w = cliWorld(t);
  await w.odin(['save', 'Uno', 'uno', '--org', 'acme']);
  await w.odin(['save', 'Dos', 'dos', '--project', 'otro']);
  const all = await w.odin(['projects', 'list']);
  assert.match(all.out, /^Projects \(2\):\n/);
  const scoped = await w.odin(['projects', 'list', '--org', 'acme']);
  assert.equal(scoped.code, 0);
  assert.match(scoped.out, /^Projects \(1\) — org: acme\n {2}mi-repo /);
  assert.equal((await w.odin(['projects', 'list', '--org', 'nadie'])).out, 'No projects found.\n');
  const missing = await w.odin(['projects', 'list', '--org']);
  assert.equal(missing.code, 1);
  assert.equal(missing.err, 'error: --org requires a value\n');
});
