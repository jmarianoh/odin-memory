import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../../../src/cli/index.js';
import { acquireStartLock, pidfilePath, processAlive, readPidfile, removePidfileIfUnchanged, writeRecord } from '../../../src/daemon/index.js';
import { VERSION } from '../../../src/version/index.js';

/** Directorio de datos temporal; al terminar detiene el servidor que haya quedado en marcha. */
function world(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'odin-daemon-')));
  const dataDir = join(root, 'data');
  const env = { PATH: process.env.PATH, HOME: root, ODIN_DATA_DIR: dataDir };
  const odin = async (args, { env: extra = {}, ...overrides } = {}) => {
    let out = '';
    let err = '';
    const code = await run(args, {
      env: { ...env, ...extra }, cwd: () => root, home: () => root, out: (s) => { out += s; }, err: (s) => { err += s; },
      ...overrides, daemon: { pollMs: 20, lockMs: 200, ...overrides.daemon },
    });
    return { code, out, err };
  };
  t.after(async () => {
    if (existsSync(pidfilePath(dataDir))) await odin(['stop']);
    rmSync(root, { recursive: true, force: true });
  });
  return { root, dataDir, odin, pidfile: pidfilePath(dataDir), log: join(dataDir, 'serve.log') };
}

/** Servicio HTTP ajeno que responde siempre lo mismo. */
async function listener(t, body = '{}', status = 200) {
  const server = createServer((req, res) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(body);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  return server.address().port;
}

async function freePort() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** Proceso vivo que no es el servidor. */
function stranger(t) {
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  t.after(() => child.kill('SIGKILL'));
  return child.pid;
}

test('run -d, ps, logs, restart y stop gestionan un servidor real', async (t) => {
  const w = world(t);
  const port = await freePort();
  const started = await w.odin(['run', '-d', '-p', String(port)]);
  assert.equal(started.code, 0, started.err);
  const record = readPidfile(w.pidfile);
  assert.equal(started.out, `Started odin daemon: pid ${record.pid} on port ${port}\n`);
  assert.equal(record.port, port);
  assert.match(record.token, /^[0-9a-f]{32}$/);
  if (process.platform !== 'win32') for (const path of [w.pidfile, w.log]) assert.equal(statSync(path).mode & 0o777, 0o600, path);
  assert.equal(existsSync(join(w.dataDir, '.serve-ready.json')), false);
  const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
  assert.equal(health.daemon_token, record.token);

  assert.deepEqual(await w.odin(['ps']), { code: 0, out: `running (pid ${record.pid}) on port ${port}\nVersions: server ${VERSION}; installed CLI ${VERSION}\n`, err: '' });
  assert.match((await w.odin(['logs'])).out, new RegExp(`HTTP server listening on 127\\.0\\.0\\.1:${port}`));
  const twice = await w.odin(['run', '-d', '-p', String(port)]);
  assert.deepEqual([twice.code, twice.err], [1, `odin: already running (pid ${record.pid}) on port ${port}; use \`odin stop\` before starting again\n`]);
  const foreground = await w.odin(['serve', String(port)]);
  assert.deepEqual([foreground.code, foreground.err.trim().split('\n').at(-1)], [1, `odin: odin server: listen 127.0.0.1:${port}: an existing instance owns the port`]);

  for (const args of [['restart', '-p', 'x'], ['restart', '--wat'], ['stop', '--wat']]) assert.equal((await w.odin(args)).code, 1);
  assert.equal((await w.odin(['restart'], { env: { ODIN_SOCKET: '/tmp/x' } })).err, 'odin: restart manages a TCP daemon; unset ODIN_SOCKET\n');
  assert.equal(processAlive(record.pid), true, 'un argumento erróneo no detiene nada');

  const restarted = await w.odin(['restart']);
  assert.equal(restarted.code, 0, restarted.err);
  const next = readPidfile(w.pidfile);
  assert.equal(restarted.out, `Stopped odin daemon (pid ${record.pid})\nStarted odin daemon: pid ${next.pid} on port ${port}\n`);
  assert.notEqual(next.pid, record.pid);

  assert.deepEqual(await w.odin(['stop']), { code: 0, out: `Stopped odin daemon (pid ${next.pid})\n`, err: '' });
  assert.equal(processAlive(next.pid), false);
  assert.equal(existsSync(w.pidfile), false);
  assert.match(readFileSync(w.log, 'utf8'), /shutting down/, 'cerró con suavidad');
});

test('run -d informa con el final del registro si el servidor no arranca', async (t) => {
  const w = world(t);
  mkdirSync(w.dataDir, { recursive: true });
  writeFileSync(join(w.dataDir, 'odin.db'), 'esto no es una base de datos');
  const r = await w.odin(['run', '-d', '-p', String(await freePort())]);
  assert.equal(r.code, 1);
  assert.match(r.err, /^odin: daemon did not start; recent log lines from .*serve\.log:\n.*not a database/s);
  assert.equal(existsSync(w.pidfile), false);
});

test('un arranque que agota el plazo no deja el hijo vivo', async (t) => {
  const w = world(t);
  const port = await freePort();
  const r = await w.odin(['run', '-d', '-p', String(port)], { daemon: { readyMs: 1 } });
  assert.equal(r.code, 1);
  assert.equal(existsSync(w.pidfile), false);
  await assert.rejects(fetch(`http://127.0.0.1:${port}/health`));
});

test('sin servidor: ps, stop y logs lo dicen y terminan con 1', async (t) => {
  const w = world(t);
  const env = { ODIN_PORT: String(await freePort()) };
  assert.deepEqual(await w.odin(['ps'], { env }), { code: 1, out: 'not running\n', err: 'odin: daemon is not running\n' });
  assert.deepEqual(await w.odin(['stop'], { env }), { code: 1, out: '', err: 'odin: no daemon pidfile; nothing to stop\n' });
  assert.equal((await w.odin(['logs'])).err, `odin: no daemon log yet at ${w.log}\n`);
  assert.equal(existsSync(w.dataDir), false, 'consultar no crea el directorio de datos');
});

test('un registro de un proceso muerto se limpia', async (t) => {
  const w = world(t);
  mkdirSync(w.dataDir);
  const child = spawn(process.execPath, ['-e', '']);
  await new Promise((resolve) => child.once('exit', resolve));
  const record = { pid: child.pid, port: await freePort(), token: 'x' };
  writeRecord(w.pidfile, record);
  assert.deepEqual(await w.odin(['stop']), { code: 0, out: `Removed stale pidfile (pid ${child.pid} was not running)\n`, err: '' });
  writeRecord(w.pidfile, record);
  assert.equal((await w.odin(['ps'])).out, 'not running\n');
  assert.equal(existsSync(w.pidfile), false);
});

test('nunca se envía una señal a un proceso sin confirmar', async (t) => {
  const w = world(t);
  mkdirSync(w.dataDir);
  const pid = stranger(t);
  const port = await listener(t, '{"service":"odin-memory","daemon_token":"otro"}');
  const cases = [
    [{ pid, port, token: 'mio' }, /^odin: pid \d+ is alive but not confirmed as the odin daemon on port \d+; not signaling; .*unmanaged Odin listener on port \d+ .*: daemon pid not confirmed\n$/],
    [{ pid, port, token: '' }, /not confirmed/],
    [{ pid, port: await listener(t, 'x', 500), token: 'mio' }, /unknown listener on port/],
    [{ pid, port: await freePort(), token: 'mio' }, /no listener answered on port/],
  ];
  for (const [record, message] of cases) {
    writeRecord(w.pidfile, record);
    const r = await w.odin(['stop']);
    assert.equal(r.code, 1);
    assert.match(r.err, message);
    assert.equal(processAlive(pid), true);
    assert.deepEqual(readPidfile(w.pidfile), record, 'el registro se conserva');
  }
  // Ni siquiera confirmado por el token: el propio proceso queda excluido.
  writeRecord(w.pidfile, { pid: process.pid, port: await listener(t, '{"daemon_token":"mio"}'), token: 'mio' });
  assert.match((await w.odin(['stop'])).err, /refusing to signal own process/);
  rmSync(w.pidfile);
});

test('run -d no arranca sobre un puerto ajeno ni sobre un registro dudoso', async (t) => {
  const w = world(t);
  mkdirSync(w.dataDir);
  const busy = await listener(t);
  const pid = stranger(t);
  assert.match((await w.odin(['run', '-d', '-p', String(busy)])).err, /^odin: unknown listener on port \d+ \(owning PID unavailable\); not managed by this pidfile/);
  writeRecord(w.pidfile, { pid, port: await listener(t, '', 503), token: 'mio' });
  assert.match((await w.odin(['run', '-d'])).err, /is bound but \/health did not confirm the daemon/);
  assert.equal(existsSync(w.pidfile), true);
  writeRecord(w.pidfile, { pid, port: busy, token: '' });
  assert.match((await w.odin(['run', '-d'])).err, /legacy record without a start token/);
  assert.match((await w.odin(['ps'])).out, /^unmanaged legacy record/);
  // Otro servidor responde en el puerto anotado: el registro ya no vale, pero el puerto pedido sigue ocupado.
  writeRecord(w.pidfile, { pid, port: busy, token: 'mio' });
  const r = await w.odin(['run', '-d', '-p', String(busy)]);
  assert.match(r.out, /^Clearing unmanaged pidfile/);
  assert.match(r.err, /unknown listener/);
  assert.equal(existsSync(w.pidfile), false);
  assert.equal(processAlive(pid), true);
});

test('los argumentos de run se validan', async (t) => {
  const w = world(t);
  const err = async (args, env) => (await w.odin(['run', ...args], { env })).err;
  assert.equal(await err(['-p']), 'odin: -p requires a port\n');
  for (const bad of ['0', '65536', 'x', '']) assert.equal(await err([`-p=${bad}`]), `odin: -p requires a port between 1 and 65535, got "${bad}"\n`);
  assert.equal(await err(['7438']), 'odin: unknown run argument: 7438\n');
  assert.equal(await err(['-d'], { ODIN_SOCKET: '/tmp/x' }), 'odin: run -d manages a TCP daemon; unset ODIN_SOCKET\n');
  assert.equal(await err(['-p', '9000'], { ODIN_SOCKET: '/tmp/x' }), 'odin: socket transport cannot be combined with an explicit TCP port\n');
});

test('logs -f sigue lo que se añade al registro', async (t) => {
  const w = world(t);
  mkdirSync(w.dataDir);
  writeFileSync(w.log, 'uno\n');
  const controller = new AbortController();
  let out = '';
  const following = w.odin(['logs', '-f'], { out: (s) => { out += s; }, daemon: { signal: controller.signal } });
  appendFileSync(w.log, 'dos ñ\n');
  for (let i = 0; i < 100 && !out.includes('dos'); i++) await new Promise((r) => setTimeout(r, 20));
  controller.abort();
  assert.equal((await following).code, 0);
  assert.equal(out, 'uno\ndos ñ\n');
});

test('el bloqueo de arranque excluye y se suelta con su dueño', async (t) => {
  const w = world(t);
  mkdirSync(w.dataDir);
  const release = await acquireStartLock(w.dataDir, 0);
  await assert.rejects(acquireStartLock(w.dataDir, 100), /another start is in progress on this data directory \(lock file .*serve\.lock\)/);
  assert.match((await w.odin(['stop'])).err, /another start is in progress/);
  release();
  release();
  (await acquireStartLock(w.dataDir, 0))();

  // También entre procesos, y la muerte del dueño lo libera.
  const module = new URL('../../../src/daemon/index.js', import.meta.url).href;
  const child = spawn(process.execPath, ['--input-type=module', '-e', `const { acquireStartLock } = await import(${JSON.stringify(module)}); globalThis.r = await acquireStartLock(process.argv[1], 0); process.stdout.write('listo'); setInterval(() => {}, 1000);`, w.dataDir], { stdio: ['ignore', 'pipe', 'ignore'] });
  await new Promise((resolve) => child.stdout.once('data', resolve));
  await assert.rejects(acquireStartLock(w.dataDir, 0), /another start/);
  child.kill('SIGKILL');
  (await acquireStartLock(w.dataDir, 2000))();
});

test('el archivo de proceso rechaza registros imposibles y solo borra el suyo', (t) => {
  const w = world(t);
  mkdirSync(w.dataDir);
  assert.equal(readPidfile(w.pidfile), null);
  for (const bad of ['', 'x', '[]', 'null', '{"pid":0,"port":1}', '{"pid":4294967296,"port":1}', '{"pid":1.5,"port":1}', '{"pid":2,"port":-1}', '{"pid":2,"port":1,"token":3}']) {
    writeFileSync(w.pidfile, bad);
    assert.throws(() => readPidfile(w.pidfile), /daemon: parse pidfile .*: invalid record/, bad);
  }
  rmSync(w.pidfile);
  for (const pid of [0, -1, 2 ** 32, NaN]) assert.equal(processAlive(pid), false);
  const record = { pid: 4_000_000, port: 1, token: 'nuevo' };
  writeRecord(w.pidfile, record);
  removePidfileIfUnchanged(w.pidfile, { ...record, token: 'viejo' });
  assert.deepEqual(readPidfile(w.pidfile), record);
  removePidfileIfUnchanged(w.pidfile, record);
  assert.equal(existsSync(w.pidfile), false);
});
