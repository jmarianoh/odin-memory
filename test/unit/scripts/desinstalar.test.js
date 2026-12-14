import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const SCRIPT = fileURLToPath(new URL('../../../scripts/desinstalar-odin.sh', import.meta.url));
const run = promisify(execFile);

/** HOME falso con una instalación de odin; `npm` y `pgrep` son dobles para no ver el sistema real. */
function world(t) {
  const home = mkdtempSync(join(tmpdir(), 'odin-desinstalar-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const bin = join(home, 'bin');
  const data = join(home, '.odin-memory');
  const copilot = join(home, '.copilot');
  for (const dir of [bin, data, copilot]) mkdirSync(dir);
  for (const name of ['npm', 'pgrep']) writeFileSync(join(bin, name), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  symlinkSync(process.execPath, join(bin, 'node'));
  writeFileSync(join(data, 'odin.db'), 'datos');
  const mcp = join(copilot, 'mcp-config.json');
  writeFileSync(mcp, JSON.stringify({ mcpServers: { 'odin-memory': { command: 'odin' }, otro: { command: 'otro' } } }));
  const instructions = join(copilot, 'copilot-instructions.md');
  writeFileSync(instructions, 'mío\n<!-- BEGIN ODIN MEMORY PROTOCOL -->\nx\n<!-- END ODIN MEMORY PROTOCOL -->\n');
  const env = { HOME: home, PATH: `${bin}:/usr/bin:/bin` };
  return { home, data, mcp, instructions, uninstall: (...args) => run('bash', [SCRIPT, ...args], { env }) };
}

/** Lanza un proceso y lo anota en serve.pid. */
function daemon(t, data, command, args) {
  const child = spawn(command, args, { stdio: 'ignore' });
  t.after(() => child.kill('SIGKILL'));
  writeFileSync(join(data, 'serve.pid'), `${JSON.stringify({ pid: child.pid, port: 7438, token: 'x' })}\n`);
  return child;
}

const skip = process.platform === 'win32' && 'requiere bash';

test('desinstalar: sin --yes no cambia nada', { skip }, async (t) => {
  const w = world(t);
  const before = [readFileSync(w.mcp, 'utf8'), readFileSync(w.instructions, 'utf8'), readdirSync(w.home)];
  const { stdout } = await w.uninstall();
  assert.match(stdout, /SIMULACRO/);
  assert.match(stdout, /borrar .*\.odin-memory/);
  assert.deepEqual([readFileSync(w.mcp, 'utf8'), readFileSync(w.instructions, 'utf8'), readdirSync(w.home)], before);
});

test('desinstalar: --yes quita solo lo de odin, guarda copia y para el servidor', { skip }, async (t) => {
  const w = world(t);
  const fake = join(w.home, 'odin.js');
  writeFileSync(fake, 'setInterval(() => {}, 1000);\n');
  const child = daemon(t, w.data, process.execPath, [fake, 'serve', '7438']);
  await w.uninstall('--yes');
  assert.equal(child.signalCode, 'SIGTERM');
  assert.deepEqual(JSON.parse(readFileSync(w.mcp, 'utf8')), { mcpServers: { otro: { command: 'otro' } } });
  assert.equal(readFileSync(w.instructions, 'utf8'), 'mío\n');
  assert.equal(existsSync(w.data), false);
  assert.ok(readdirSync(w.home).some((name) => /^odin-memory-backup-.*\.tar\.gz$/.test(name)));
});

test('desinstalar: un serve.pid antiguo no mata el proceso ajeno que heredó el PID', { skip }, async (t) => {
  const w = world(t);
  const child = daemon(t, w.data, 'sleep', ['60']);
  await w.uninstall('--yes', '--keep-data');
  assert.equal(child.signalCode, null);
  assert.equal(child.exitCode, null);
  assert.equal(existsSync(join(w.data, 'odin.db')), true);
});
