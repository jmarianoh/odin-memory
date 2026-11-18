import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { join } from 'node:path';
import { daemonVersionStatus, parseRunArgs, resolveRestartPort } from '../../../src/cli/commands/daemon.js';
import {
  NoPidfileError, StartLockHeldError, acquireStartLock, pidfilePath, probeDaemon, processAlive, readPidfile, readRunReadiness, removePidfile, writePidfile,
  writeRunReadiness,
} from '../../../src/daemon/index.js';
import { HttpServer } from '../../../src/server/index.js';
import { openTempStore, tempDir } from '../store/helpers.js';
import { cliWorld } from './helpers.js';

/** Un puerto TCP libre en 127.0.0.1. */
function freePort() {
  return new Promise((resolve, reject) => {
    const server = createNetServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

/** Un proceso que duerme hasta que la prueba termina (un PID vivo que no es odin). */
function sleeper(t) {
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  t.after(() => child.kill('SIGKILL'));
  return child.pid;
}

test('parseRunArgs: -d, -p con sus dos formas, ODIN_PORT y ODIN_SOCKET', () => {
  assert.deepEqual(parseRunArgs([], {}), { detach: false, port: 7438, portExplicit: false });
  assert.deepEqual(parseRunArgs(['-d', '-p', '9000'], {}), { detach: true, port: 9000, portExplicit: true });
  assert.deepEqual(parseRunArgs(['--detach', '-p=9001'], { ODIN_PORT: '8000' }), { detach: true, port: 9001, portExplicit: true });
  assert.equal(parseRunArgs([], { ODIN_PORT: ' 8000 ' }).port, 8000);
  assert.equal(parseRunArgs([], { ODIN_PORT: '70000' }).port, 7438);
  assert.throws(() => parseRunArgs(['-p'], {}), { message: '-p requires a port' });
  assert.throws(() => parseRunArgs(['-p', '0'], {}), { message: '-p requires a port between 1 and 65535, got "0"' });
  assert.throws(() => parseRunArgs(['-p=x'], {}), { message: '-p requires a port between 1 and 65535, got "x"' });
  assert.throws(() => parseRunArgs(['--wat'], {}), { message: 'unknown run argument: --wat' });
  assert.throws(() => parseRunArgs(['-d'], { ODIN_SOCKET: '/tmp/s' }), { message: 'run -d manages a TCP daemon; unset ODIN_SOCKET' });
  assert.throws(() => parseRunArgs(['-p', '9000'], { ODIN_SOCKET: '/tmp/s' }), { message: 'socket transport cannot be combined with an explicit TCP port' });
  assert.equal(parseRunArgs([], { ODIN_SOCKET: '/tmp/s' }).detach, false);
});

test('resolveRestartPort: -p, luego el registro, luego ODIN_PORT, luego 7438', () => {
  assert.equal(resolveRestartPort(['-p', '9100'], { port: 9200 }, { ODIN_PORT: '9300' }), 9100);
  assert.equal(resolveRestartPort([], { port: 9200 }, { ODIN_PORT: '9300' }), 9200);
  assert.equal(resolveRestartPort([], {}, { ODIN_PORT: '9300' }), 9300);
  assert.equal(resolveRestartPort([], {}, {}), 7438);
  assert.throws(() => resolveRestartPort(['-d'], {}, {}), { message: 'unknown restart argument: -d' });
});

test('daemonVersionStatus compara versiones semánticas sin metadatos de compilación', () => {
  assert.equal(daemonVersionStatus('1.2.3', 'v1.2.3+build'), 'Versions: server 1.2.3; installed CLI 1.2.3\n');
  assert.equal(daemonVersionStatus('v1.2', '1.2.0'), 'Versions: server 1.2.0; installed CLI 1.2.0\n');
  assert.equal(daemonVersionStatus('', '1.2.3'), 'Versions: server unknown; installed CLI 1.2.3\nVersion comparison unavailable.\n');
  assert.equal(daemonVersionStatus('dev', '01.2.3'), 'Versions: server unknown; installed CLI unknown\nVersion comparison unavailable.\n');
  assert.match(daemonVersionStatus('1.2.4-rc.1', '1.2.3'), /^Versions: server 1\.2\.4-rc\.1; installed CLI 1\.2\.3\nRestart pending: .*`odin restart` manages only the pidfile-tracked daemon\.\n$/);
});

test('el archivo de PID se escribe de forma atómica y rechaza registros inválidos', (t) => {
  const dir = tempDir(t);
  const path = pidfilePath(dir);
  assert.throws(() => readPidfile(path), NoPidfileError);
  writePidfile(path, { pid: 123, port: 7438, token: 'abc' });
  assert.deepEqual(readPidfile(path), { pid: 123, port: 7438, token: 'abc' });
  writePidfile(path, { pid: 124, port: 0 });
  assert.deepEqual(readPidfile(path), { pid: 124, port: 0, token: '' }, 'un registro antiguo sin testigo sigue siendo legible');
  assert.throws(() => writePidfile(path, { pid: 0, port: 1 }), /invalid pid 0/);
  assert.throws(() => writePidfile(path, { pid: 2 ** 31, port: 1 }), /invalid pid/);
  for (const bad of ['{"pid":0,"port":1}', '{"pid":2147483648,"port":1}', '{"pid":1,"port":-1}', 'basura']) {
    writeFileSync(path, bad);
    assert.throws(() => readPidfile(path), /daemon: parse pidfile .*invalid record/, bad);
  }
  removePidfile(path);
  removePidfile(path);
  assert.equal(existsSync(path), false);
});

test('processAlive: vivo, propio y grupos de procesos', (t) => {
  assert.equal(processAlive(process.pid), true);
  assert.equal(processAlive(sleeper(t)), true);
  for (const pid of [0, -1, 2 ** 31]) assert.equal(processAlive(pid), false);
});

test('el bloqueo de arranque es exclusivo y se libera', async (t) => {
  const dir = tempDir(t);
  const first = await acquireStartLock(dir, 0);
  await assert.rejects(acquireStartLock(dir, 0), StartLockHeldError);
  await assert.rejects(acquireStartLock(dir, 120), /another start is in progress.*never needs removal/);
  first.release();
  first.release();
  (await acquireStartLock(dir, 0)).release();
});

test('el aviso de disponibilidad solo vale con el testigo de este arranque', (t) => {
  const dir = tempDir(t);
  const ready = join(dir, '.serve-ready.json');
  writeRunReadiness(dir, ready, 'tok', { port: 7555 }, 4242);
  assert.deepEqual(readPidfile(pidfilePath(dir)), { pid: 4242, port: 7555, token: 'tok' });
  assert.deepEqual(readRunReadiness(ready, 'tok'), { token: 'tok', pid: 4242, port: 7555 });
  assert.equal(readRunReadiness(ready, 'otro'), null);
  assert.throws(() => writeRunReadiness(dir, ready, 'tok', '/tmp/socket'), /daemon listener is not TCP/);
});

test('/health publica el testigo solo en un demonio y la sonda lo lee', async (t) => {
  const store = openTempStore(t);
  const daemon = new HttpServer(store, { port: 0, version: '1.2.3', daemonToken: 'secreto', log: () => {} });
  const { address } = await daemon.listen();
  t.after(() => daemon.shutdown(100));
  assert.deepEqual(await probeDaemon(address.port), { status: 'running', port: address.port, token: 'secreto', version: '1.2.3', service: 'odin-memory' });
  const plain = new HttpServer(openTempStore(t), { port: 0, log: () => {} });
  const listening = await plain.listen();
  t.after(() => plain.shutdown(100));
  const res = await fetch(`http://127.0.0.1:${listening.address.port}/health`);
  assert.equal('daemon_token' in (await res.json()), false);
  const closed = await freePort();
  assert.equal((await probeDaemon(closed)).status, 'not_running');
});

test('ciclo completo: run -d, ps, logs, stop y restart sobre un hijo real', async (t) => {
  const w = cliWorld(t);
  const port = await freePort();
  const started = await w.odin(['run', '-d', '-p', String(port)]);
  t.after(async () => {
    try {
      const record = readPidfile(pidfilePath(w.dataDir));
      if (processAlive(record.pid)) process.kill(record.pid, 'SIGKILL');
    } catch {
      // sin demonio que limpiar
    }
  });
  assert.equal(started.code, 0, started.err);
  const match = /^Started odin daemon: pid (\d+) on port (\d+)\n$/.exec(started.out);
  assert.ok(match, started.out);
  assert.equal(Number(match[2]), port);
  const record = readPidfile(pidfilePath(w.dataDir));
  assert.equal(record.pid, Number(match[1]));
  assert.equal(record.port, port);
  assert.match(record.token, /^[0-9a-f]{32}$/);
  assert.equal(existsSync(join(w.dataDir, '.serve-ready.json')), false, 'el aviso se borra tras leerlo');

  const ps = await w.odin(['ps']);
  assert.equal(ps.code, 0, ps.err);
  assert.match(ps.out, new RegExp(`^running \\(pid ${record.pid}\\) on port ${port}\\nVersions: server (\\S+); installed CLI \\1\\n$`));

  const again = await w.odin(['run', '-d', '-p', String(port)]);
  assert.equal(again.code, 1);
  assert.equal(again.err, `odin: already running (pid ${record.pid}) on port ${port}; use \`odin stop\` before starting again\n`);

  const logs = await w.odin(['logs']);
  assert.equal(logs.code, 0);
  assert.match(logs.out, new RegExp(`HTTP server listening on 127\\.0\\.0\\.1:${port}`));
  assert.equal(readFileSync(join(w.dataDir, 'serve.log'), 'utf8'), logs.out);

  assert.equal((await w.odin(['stop', 'now'])).err, 'odin: unknown stop argument: now\n');
  const stopped = await w.odin(['stop']);
  assert.equal(stopped.code, 0, stopped.err);
  assert.equal(stopped.out, `Stopped odin daemon (pid ${record.pid})\n`);
  assert.equal(processAlive(record.pid), false);
  assert.equal(existsSync(pidfilePath(w.dataDir)), false);

  const down = await w.odin(['ps'], { env: { ODIN_PORT: String(port) } });
  assert.deepEqual([down.code, down.out, down.err], [1, 'not running\n', 'odin: daemon is not running\n']);
  const nothing = await w.odin(['stop'], { env: { ODIN_PORT: String(port) } });
  assert.deepEqual([nothing.code, nothing.err], [1, 'odin: no daemon pidfile; nothing to stop\n']);

  const restarted = await w.odin(['restart', '-p', String(port)]);
  assert.equal(restarted.code, 0, restarted.err);
  const second = readPidfile(pidfilePath(w.dataDir));
  assert.notEqual(second.token, record.token);
  const restartedAgain = await w.odin(['restart']);
  assert.equal(restartedAgain.code, 0, restartedAgain.err);
  assert.match(restartedAgain.out, new RegExp(`^Stopped odin daemon \\(pid ${second.pid}\\)\\nStarted odin daemon: pid \\d+ on port ${port}\\n$`), 'reutiliza el puerto del registro');
  assert.equal(processAlive(second.pid), false);
  assert.equal((await w.odin(['stop'])).code, 0);
});

test('un registro viejo se limpia y uno antiguo sin testigo nunca recibe señales', async (t) => {
  const w = cliWorld(t);
  const port = await freePort();
  const env = { ODIN_PORT: String(port) };
  mkdirSync(w.dataDir, { recursive: true });
  const dead = spawn(process.execPath, ['-e', ''], { stdio: 'ignore' });
  await new Promise((resolve) => dead.on('exit', resolve));
  writePidfile(pidfilePath(w.dataDir), { pid: dead.pid, port, token: 'viejo' });
  const ps = await w.odin(['ps'], { env });
  assert.deepEqual([ps.code, ps.out], [1, 'not running\n']);
  assert.equal(existsSync(pidfilePath(w.dataDir)), false);

  writePidfile(pidfilePath(w.dataDir), { pid: dead.pid, port, token: 'viejo' });
  assert.equal((await w.odin(['stop'], { env })).out, `Removed stale pidfile (pid ${dead.pid} was not running)\n`);

  const alive = sleeper(t);
  writePidfile(pidfilePath(w.dataDir), { pid: alive, port });
  const legacy = await w.odin(['ps'], { env });
  assert.equal(legacy.code, 1);
  assert.equal(legacy.out, `unmanaged legacy record (pid ${alive}) on port ${port}; daemon identity unavailable\n`);
  assert.equal(legacy.err, 'odin: legacy daemon record has no start token; verify the process manually: daemon pid not confirmed\n');
  const stop = await w.odin(['stop'], { env });
  assert.equal(stop.code, 1);
  assert.match(stop.err, new RegExp(`^odin: pid ${alive} is alive but not confirmed as the odin daemon on port ${port}; not signaling; .*listener observation: no listener answered on port ${port}: daemon pid not confirmed\\n$`));
  assert.equal(processAlive(alive), true, 'el PID no confirmado sigue vivo');
  const run = await w.odin(['run', '-d', '-p', String(port)]);
  assert.equal(run.code, 1);
  assert.match(run.err, /has a legacy record without a start token; record kept at/);

  // Un testigo que no responde nadie es un registro no gestionado: la admisión lo limpia.
  writePidfile(pidfilePath(w.dataDir), { pid: alive, port, token: 'ajeno' });
  const restarted = await w.odin(['run', '-d', '-p', String(port)]);
  t.after(() => {
    try {
      process.kill(readPidfile(pidfilePath(w.dataDir)).pid, 'SIGKILL');
    } catch {
      // ya parado
    }
  });
  assert.equal(restarted.code, 0, restarted.err);
  assert.match(restarted.out, new RegExp(`^Clearing unmanaged pidfile \\(pid ${alive} not confirmed as the daemon on port ${port}\\)\\nStarted odin daemon: `));
  assert.equal(processAlive(alive), true);
  assert.equal((await w.odin(['stop'])).code, 0);
});

test('un puerto ocupado por un listener ajeno impide arrancar sin adoptarlo', async (t) => {
  const w = cliWorld(t);
  const foreign = createServer((req, res) => res.end('hola'));
  await new Promise((resolve) => foreign.listen(0, '127.0.0.1', resolve));
  t.after(() => foreign.close());
  const { port } = foreign.address();
  const run = await w.odin(['run', '-d', '-p', String(port)]);
  assert.equal(run.code, 1);
  assert.equal(run.err, `odin: unknown listener on port ${port} (owning PID unavailable); not managed by this pidfile; not signaling or adopting it; verify the owner locally and stop it manually if appropriate\n`);

  const odin = new HttpServer(openTempStore(t), { port: 0, log: () => {} });
  const { address } = await odin.listen();
  t.after(() => odin.shutdown(100));
  const ps = await w.odin(['ps'], { env: { ODIN_PORT: String(address.port) } });
  assert.equal(ps.code, 1);
  assert.match(ps.err, new RegExp(`^odin: unmanaged Odin listener on port ${address.port} `));
});

test('los verbos validan sus argumentos y logs exige un log', async (t) => {
  const w = cliWorld(t);
  assert.equal((await w.odin(['ps', 'x'])).err, 'odin: unknown ps argument: x\n');
  assert.equal((await w.odin(['logs', '--tail'])).err, 'odin: unknown logs argument: --tail\n');
  assert.match((await w.odin(['logs'])).err, /^odin: no daemon log yet at .*serve\.log\n$/);
  assert.equal((await w.odin(['restart'], { env: { ODIN_SOCKET: '/tmp/s' } })).err, 'odin: restart manages a TCP daemon; unset ODIN_SOCKET\n');
  assert.equal((await w.odin(['restart', '-p'])).err, 'odin: -p requires a port\n');
  assert.equal((await w.odin(['run', '-x'])).err, 'odin: unknown run argument: -x\n');
});

test('logs -f sigue lo que se añade hasta que se cancela', async (t) => {
  const w = cliWorld(t);
  mkdirSync(w.dataDir, { recursive: true });
  const log = join(w.dataDir, 'serve.log');
  writeFileSync(log, 'uno\n');
  const controller = new AbortController();
  let ticks = 0;
  const sleep = async () => {
    ticks += 1;
    if (ticks === 1) writeFileSync(log, 'uno\ndos\n');
    if (ticks === 2) controller.abort();
  };
  const r = await w.odin(['logs', '-f'], { overrides: { daemon: { sleep, signal: controller.signal } } });
  assert.deepEqual([r.code, r.out], [0, 'uno\ndos\n']);
});

test('serve falla si la misma instancia ya posee el puerto', async (t) => {
  const w = cliWorld(t);
  const store = w.store();
  const first = new HttpServer(store, { port: 0, log: () => {} });
  const { address } = await first.listen();
  t.after(() => first.shutdown(100));
  const r = await w.odin(['serve', String(address.port)], { overrides: { serve: { log: () => {} } } });
  assert.equal(r.code, 1);
  assert.equal(r.err, `odin: odin server: listen 127.0.0.1:${address.port}: an existing instance owns the port\n`);
});

test('un hijo que sale sin avisar deja un error con el final del log y ningún registro', async (t) => {
  const w = cliWorld(t);
  const port = await freePort();
  const spawnFailing = (_port, env, logFd) => {
    writeFileSync(logFd, 'línea 1\nodin: listen falló\n');
    writePidfile(pidfilePath(w.dataDir), { pid: process.pid, port, token: env.ODIN_RUN_READY_TOKEN });
    return { pid: 2 ** 31 - 2, exited: () => true };
  };
  const r = await w.odin(['run', '-d', '-p', String(port)], { overrides: { daemon: { spawn: spawnFailing } } });
  assert.equal(r.code, 1);
  assert.match(r.err, /^odin: daemon did not start; recent log lines from .*serve\.log:\nlínea 1\nodin: listen falló\n$/);
  assert.equal(existsSync(pidfilePath(w.dataDir)), false, 'el registro de este arranque se borra');
});
