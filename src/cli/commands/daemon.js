import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import {
  acquireStartLock, daemonVersionStatus, identityConfirmed, logPath, pidfilePath, probeLocalDaemon, processAlive, readPidfile, readyPath, removePidfile,
  removePidfileIfUnchanged, writeRecord,
} from '../../daemon/index.js';
import { goTrim } from '../../store/text.js';
import { VERSION } from '../../version/index.js';
import { fatal, fsErrorText } from '../runtime.js';
import { DEFAULT_PORT, serveWith } from './serve.js';

/**
 * Servidor en segundo plano: `odin run [-d]`, `ps`, `stop`, `logs` y `restart`.
 * Solo gestionan el servidor anotado en `serve.pid`. No buscan procesos ni
 * puertos, y solo envían señales a un proceso cuyo token confirma `/health`.
 */

export const ENV_READY_FILE = 'ODIN_RUN_READY_FILE';
export const ENV_READY_TOKEN = 'ODIN_RUN_READY_TOKEN';

const TIMING = { readyMs: 15_000, lockMs: 20_000, termMs: 10_000, killMs: 5_000, pollMs: 100 };
const BIN = fileURLToPath(new URL('../../../bin/odin.js', import.meta.url));

/** El proceso anotado vive, pero `/health` no confirma que sea el servidor. */
class DaemonUnconfirmedError extends Error {
  constructor(message) {
    super(`${message}: daemon pid not confirmed`);
    this.name = 'DaemonUnconfirmedError';
  }
}

const timing = (cli) => ({ ...TIMING, ...cli.daemon });
const probe = (cli, port) => (cli.probeDaemon ?? probeLocalDaemon)(port);

const verb = (fn) => async (cli, config) => {
  try {
    await fn(cli, config, cli.args.slice(1));
  } catch (err) {
    if (err?.name === 'CliExit') throw err;
    fatal(cli, err);
  }
};

function parsePort(text) {
  const port = /^\d+$/.test(text) ? Number(text) : 0;
  if (port < 1 || port > 65535) throw new Error(`-p requires a port between 1 and 65535, got ${JSON.stringify(text)}`);
  return port;
}

const envPort = (env) => {
  const text = goTrim(env.ODIN_PORT ?? '');
  const port = /^\d+$/.test(text) ? Number(text) : 0;
  return port > 0 && port <= 65535 ? port : DEFAULT_PORT;
};

/** `-p PUERTO`, `-p=PUERTO` y, si el comando lo admite, `-d`/`--detach`. `port` es 0 si no se indicó. */
function parseArgs(name, args, allowDetach) {
  const options = { detach: false, port: 0 };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (allowDetach && (arg === '-d' || arg === '--detach')) options.detach = true;
    else if (arg === '-p') {
      if (i + 1 >= args.length) throw new Error('-p requires a port');
      options.port = parsePort(args[++i]);
    } else if (arg.startsWith('-p=')) options.port = parsePort(arg.slice(3));
    else throw new Error(`unknown ${name} argument: ${arg}`);
  }
  return options;
}

// ─── Puerto ocupado ─────────────────────────────────────────────────────────

function listenerObservation(port, result) {
  if (result.status === 'not_running') return `no listener answered on port ${port}`;
  const kind = result.status === 'running' && result.service !== '' ? 'unmanaged Odin listener' : 'unknown listener';
  return `${kind} on port ${port} (owning PID unavailable); not managed by this pidfile; not signaling or adopting it; verify the owner locally and stop it manually if appropriate`;
}

/** Falla si alguien ajeno a `serve.pid` ocupa el puerto; nunca lo adopta ni le envía señales. */
async function assertPortFree(cli, port) {
  const result = await probe(cli, port);
  if (result.status !== 'not_running') throw new Error(listenerObservation(port, result));
}

// ─── run ────────────────────────────────────────────────────────────────────

/** `odin run [-d] [-p PUERTO]`: sin `-d` sirve en primer plano como `odin serve`. */
export async function cmdRun(cli, config) {
  let options;
  const socketPath = goTrim(cli.env.ODIN_SOCKET ?? '');
  try {
    options = parseArgs('run', cli.args.slice(1), true);
    if (socketPath !== '' && options.detach) throw new Error('run -d manages a TCP daemon; unset ODIN_SOCKET');
    if (socketPath !== '' && options.port !== 0) throw new Error('socket transport cannot be combined with an explicit TCP port');
  } catch (err) {
    return fatal(cli, err);
  }
  const port = options.port || envPort(cli.env);
  if (!options.detach) return serveWith(cli, config, { sessionOwned: false, port, socketPath });
  try {
    return await runDetached(cli, config, port);
  } catch (err) {
    return fatal(cli, err);
  }
}

/**
 * Rechaza un segundo arranque mientras vive el servidor anotado y retira el registro
 * si hay pruebas de que ya no vale. Un puerto que no confirma la identidad no es prueba.
 */
async function assertStartable(cli, dataDir, port) {
  const path = pidfilePath(dataDir);
  const record = readPidfile(path);
  if (record && processAlive(record.pid)) {
    if (record.token === '') {
      throw new DaemonUnconfirmedError(`pid ${record.pid} has a legacy record without a start token; record kept at ${path}; verify the process and stop it manually only if it is the daemon, or remove the record only if stale`);
    }
    const recorded = record.port || port;
    const result = await probe(cli, recorded);
    if (identityConfirmed(record, result)) throw new Error(`already running (pid ${record.pid}) on port ${recorded}; use \`odin stop\` before starting again`);
    if (result.status === 'unreachable') {
      throw new Error(`port ${recorded} is bound but /health did not confirm the daemon (pid ${record.pid} may still be alive); record kept at ${path}; retry when it answers, or verify pid ${record.pid} and stop it manually, or remove ${path} if the record is stale`);
    }
    cli.out(`Clearing unmanaged pidfile (pid ${record.pid} not confirmed as the daemon on port ${recorded})\n`);
  }
  if (record) removePidfile(path);
  await assertPortFree(cli, port);
}

async function runDetached(cli, { dataDir }, port) {
  const t = timing(cli);
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  // Cubre la admisión, la publicación y la limpieza: dos arranques no pueden pisarse los registros.
  const release = await acquireStartLock(dataDir, t.lockMs);
  try {
    await assertStartable(cli, dataDir, port);
    const token = randomBytes(16).toString('hex');
    const ready = readyPath(dataDir);
    rmSync(ready, { force: true });
    const log = logPath(dataDir);
    const fd = openSync(log, 'a', 0o600);
    let child;
    try {
      child = spawn(process.execPath, [BIN, 'serve', String(port)], {
        detached: true, windowsHide: true, stdio: ['ignore', fd, fd], cwd: cli.cwd(), env: { ...cli.env, [ENV_READY_FILE]: ready, [ENV_READY_TOKEN]: token },
      });
    } finally {
      closeSync(fd);
    }
    let exited = false;
    child.once('exit', () => { exited = true; });
    child.once('error', () => { exited = true; });
    const deadline = Date.now() + t.readyMs;
    while (!exited && Date.now() < deadline) {
      const report = readReadiness(ready, token);
      if (report) {
        rmSync(ready, { force: true });
        child.unref();
        cli.out(`Started odin daemon: pid ${report.pid} on port ${report.port}\n`);
        return;
      }
      await sleep(t.pollMs);
    }
    // Un hijo que tarda demasiado no puede quedar suelto y publicarse después como servidor.
    if (!exited && child.pid) await stopProcess(child.pid, t).catch(() => {});
    if (readReadiness(ready, token)) rmSync(ready, { force: true });
    if (readPidfile(pidfilePath(dataDir))?.token === token) removePidfile(pidfilePath(dataDir));
    throw new Error(`daemon did not start; recent log lines from ${log}:\n${tailFile(log, 15)}`);
  } finally {
    release();
  }
}

/** Aviso de disponibilidad de este arranque, o `null`: el token descarta el de uno anterior. */
function readReadiness(path, token) {
  try {
    const report = JSON.parse(readFileSync(path, 'utf8'));
    return report.token === token && report.pid > 0 && report.port > 0 ? report : null;
  } catch {
    return null;
  }
}

/**
 * Si este `odin serve` lo lanzó `run -d`, el token que debe publicar `/health` y la
 * acción que anota el proceso y avisa al padre una vez enlazado el puerto.
 * @param {NodeJS.ProcessEnv} env
 * @param {string} dataDir
 * @returns {{ token: string, onReady: (address: { port: number }) => void }|null}
 */
export function daemonChild(env, dataDir) {
  const [file, token] = [env[ENV_READY_FILE] ?? '', env[ENV_READY_TOKEN] ?? ''];
  if (file === '' || token === '') return null;
  // Un `odin serve` que lance este proceso no debe publicarse con su identidad.
  delete env[ENV_READY_FILE];
  delete env[ENV_READY_TOKEN];
  return {
    token,
    onReady: ({ port }) => {
      const record = { pid: process.pid, port, token };
      writeRecord(pidfilePath(dataDir), record);
      writeRecord(file, record);
    },
  };
}

function tailFile(path, lines) {
  try {
    return readFileSync(path, 'utf8').trimEnd().split('\n').slice(-lines).join('\n');
  } catch (err) {
    return `(no log available: ${fsErrorText(err, path)})`;
  }
}

// ─── ps ─────────────────────────────────────────────────────────────────────

/** `odin ps`: estado del servidor anotado. Termina con 1 si no está en marcha. */
export const cmdPs = verb(async (cli, { dataDir }, args) => {
  if (args.length > 0) throw new Error(`unknown ps argument: ${args[0]}`);
  const path = pidfilePath(dataDir);
  const notRunning = async (port) => {
    await assertPortFree(cli, port);
    cli.out('not running\n');
    throw new Error('daemon is not running');
  };
  if (!existsSync(path)) return notRunning(envPort(cli.env));
  const release = await acquireStartLock(dataDir, timing(cli).lockMs);
  try {
    const record = readPidfile(path);
    if (!record) return await notRunning(envPort(cli.env));
    if (!processAlive(record.pid)) {
      removePidfileIfUnchanged(path, record);
      return await notRunning(record.port || envPort(cli.env));
    }
    if (record.token === '') {
      cli.out(`unmanaged legacy record (pid ${record.pid}) on port ${record.port}; daemon identity unavailable\n`);
      throw new DaemonUnconfirmedError('legacy daemon record has no start token; verify the process manually');
    }
    const result = await probe(cli, record.port);
    if (!identityConfirmed(record, result)) {
      cli.out(`unreachable (pid ${record.pid}) on port ${record.port}\n`);
      throw new Error(`daemon is not answering on port ${record.port}: ${listenerObservation(record.port, result)}`);
    }
    cli.out(`running (pid ${record.pid}) on port ${record.port}\n${daemonVersionStatus(result.version, VERSION)}`);
    return undefined;
  } finally {
    release();
  }
});

// ─── stop ───────────────────────────────────────────────────────────────────

async function exitedWithin(pid, ms, pollMs) {
  const deadline = Date.now() + ms;
  while (processAlive(pid)) {
    if (Date.now() >= deadline) return false;
    await sleep(pollMs);
  }
  return true;
}

/** Pide al proceso que termine y, si no lo hace a tiempo, lo fuerza. Nunca actúa sobre el propio proceso. */
async function stopProcess(pid, { termMs, killMs, pollMs }) {
  if (pid === process.pid) throw new Error(`refusing to signal own process (pid ${pid})`);
  for (const [signal, ms] of [['SIGTERM', termMs], ['SIGKILL', killMs]]) {
    try {
      process.kill(pid, signal);
    } catch (err) {
      if (err.code === 'ESRCH') return;
      throw new Error(`${signal} daemon: ${err.message}`, { cause: err });
    }
    if (await exitedWithin(pid, ms, pollMs)) return;
  }
  throw new Error(`daemon (pid ${pid}) did not exit after SIGKILL`);
}

async function stopDaemon(cli, { dataDir }) {
  const t = timing(cli);
  const path = pidfilePath(dataDir);
  const release = existsSync(dataDir) ? await acquireStartLock(dataDir, t.lockMs) : () => {};
  try {
    const record = readPidfile(path);
    if (!record) {
      await assertPortFree(cli, envPort(cli.env));
      throw new Error('no daemon pidfile; nothing to stop');
    }
    if (!processAlive(record.pid)) {
      removePidfileIfUnchanged(path, record);
      await assertPortFree(cli, record.port || envPort(cli.env));
      cli.out(`Removed stale pidfile (pid ${record.pid} was not running)\n`);
      return;
    }
    const result = await probe(cli, record.port);
    if (!identityConfirmed(record, result)) {
      throw new DaemonUnconfirmedError(`pid ${record.pid} is alive but not confirmed as the odin daemon on port ${record.port}; not signaling; verify the process and stop it manually only if it is the daemon, or remove ${path} only if the record is stale; listener observation: ${listenerObservation(record.port, result)}`);
    }
    await stopProcess(record.pid, t); // si falla se conserva el registro: el servidor puede seguir vivo
    removePidfileIfUnchanged(path, record);
    cli.out(`Stopped odin daemon (pid ${record.pid})\n`);
  } finally {
    release();
  }
}

/** `odin stop`: detiene el servidor anotado, primero con suavidad. */
export const cmdStop = verb(async (cli, config, args) => {
  if (args.length > 0) throw new Error(`unknown stop argument: ${args[0]}`);
  await stopDaemon(cli, config);
});

// ─── logs ───────────────────────────────────────────────────────────────────

/** `odin logs [-f|--follow]`: registro del servidor; con `-f` sigue lo que se añada hasta Ctrl+C. */
export const cmdLogs = verb(async (cli, { dataDir }, args) => {
  const unknown = args.find((arg) => arg !== '-f' && arg !== '--follow');
  if (unknown !== undefined) throw new Error(`unknown logs argument: ${unknown}`);
  const path = logPath(dataDir);
  let fd;
  try {
    fd = openSync(path, 'r');
  } catch (err) {
    throw new Error(err.code === 'ENOENT' ? `no daemon log yet at ${path}` : `open daemon log: ${fsErrorText(err, path)}`, { cause: err });
  }
  const chunk = Buffer.alloc(65_536);
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const n = readSync(fd, chunk, 0, chunk.length, null);
      if (n > 0) cli.out(decoder.decode(chunk.subarray(0, n), { stream: true }));
      else if (args.length === 0 || cli.daemon?.signal?.aborted) return;
      else await sleep(timing(cli).pollMs);
    }
  } finally {
    closeSync(fd);
  }
});

// ─── restart ────────────────────────────────────────────────────────────────

/** `odin restart [-p PUERTO]`: detiene el servidor si está en marcha y lo inicia de nuevo en el mismo puerto. */
export const cmdRestart = verb(async (cli, config, args) => {
  // Todo se valida antes de detener nada: un argumento erróneo no puede tumbar un servidor sano.
  if (goTrim(cli.env.ODIN_SOCKET ?? '') !== '') throw new Error('restart manages a TCP daemon; unset ODIN_SOCKET');
  const options = parseArgs('restart', args, false);
  let record = null;
  try {
    record = readPidfile(pidfilePath(config.dataDir));
  } catch {
    // `runDetached` informa del registro ilegible
  }
  const port = options.port || record?.port || envPort(cli.env);
  if (record && processAlive(record.pid)) {
    try {
      await stopDaemon(cli, config);
    } catch (err) {
      if (!(err instanceof DaemonUnconfirmedError) || record.token === '') throw new Error(`stop daemon for restart: ${err.message}`, { cause: err });
      cli.out(`Pid ${record.pid} is alive but not confirmed as the daemon; not stopping it\n`);
    }
  }
  await runDetached(cli, config, port);
});
