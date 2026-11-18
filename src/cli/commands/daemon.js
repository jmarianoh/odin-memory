// Verbos del demonio al estilo docker: `odin run [-d] [-p PORT]`, `ps`, `stop`,
// `logs [-f]` y `restart [-p PORT]`. Solo gestionan el demonio registrado en el
// archivo de PID por `odin run -d`: nunca un servidor de sesión propia ni otro
// proceso. No escanean puertos ni matan procesos por nombre.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DAEMON_STATUS, ENV_RUN_READY_FILE, ENV_RUN_READY_TOKEN, HEALTH_SERVICE, NoPidfileError, RUN_READY_NAME, acquireStartLock, listenerOwnerPid, logPath,
  openLog, pidfilePath, probeDaemon, processAlive, readPidfile, readRunReadiness, removePidfile,
} from '../../daemon/index.js';
import { goQuote } from '../../mcp/json.js';
import { goTrim } from '../../store/text.js';
import { VERSION } from '../../version/index.js';
import { fatal, println } from '../runtime.js';
import { DEFAULT_PORT, serveWith } from './serve.js';

/** Espera tras SIGTERM antes de forzar (el plazo de gracia de `docker stop`). */
const STOP_TERM_GRACE_MS = 10_000;
/** Espera tras el cierre forzado. */
const STOP_KILL_GRACE_MS = 5_000;
const STOP_POLL_MS = 100;
const LOGS_FOLLOW_MS = 100;
const RUN_READY_TIMEOUT_MS = 15_000;
const RUN_READY_POLL_MS = 100;
/** Espera por el bloqueo de arranque de otro comando del ciclo de vida. */
const START_LOCK_WAIT_MS = 20_000;
const PROBE_TIMEOUT_MS = 1000;

const CLI_ENTRY = fileURLToPath(new URL('../../../bin/odin.js', import.meta.url));
const UNCONFIRMED = 'daemon pid not confirmed';

/** Un PID vivo que no se confirma como el demonio: nunca recibe señales. */
class DaemonUnconfirmedError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(`${message}: ${UNCONFIRMED}`);
    this.code = 'daemon_unconfirmed';
  }
}

/**
 * Sobrescrituras de pruebas (`cli.daemon`) sobre los valores reales.
 * @param {import('../runtime.js').Cli} cli
 */
function hooksOf(cli) {
  const hooks = cli.daemon ?? {};
  return {
    probe: hooks.probe ?? ((port) => probeDaemon(port, { timeoutMs: PROBE_TIMEOUT_MS })),
    spawn: hooks.spawn ?? spawnDaemon,
    stopProcess: hooks.stopProcess ?? stopDaemonProcess,
    sleep: hooks.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))),
    signal: hooks.signal,
    readyTimeoutMs: hooks.readyTimeoutMs ?? RUN_READY_TIMEOUT_MS,
    lockWaitMs: hooks.lockWaitMs ?? START_LOCK_WAIT_MS,
  };
}

/** Puerto de 1 a 65535 (`strconv.ParseUint(v, 10, 16)` distinto de cero), o `null`. */
function parsePort(value) {
  if (!/^\d+$/.test(value ?? '')) return null;
  const n = Number(value);
  return n > 0 && n <= 65535 ? n : null;
}

/** Puerto de `ODIN_PORT` si es válido; si no, `null`. */
const envPort = (env) => parsePort(goTrim(env.ODIN_PORT ?? ''));

/** Lee `-p PORT` / `-p=PORT` desde `args[i]`; devuelve el puerto y el índice consumido. */
function readPortFlag(args, i) {
  let value;
  if (args[i] === '-p') {
    if (i + 1 >= args.length) throw new Error('-p requires a port');
    value = args[++i];
  } else {
    value = args[i].slice('-p='.length);
  }
  const port = parsePort(value);
  if (port === null) throw new Error(`-p requires a port between 1 and 65535, got ${goQuote(value)}`);
  return { port, index: i };
}

/**
 * Argumentos de `odin run [-d] [-p PORT]`. El puerto: `-p`, luego `ODIN_PORT`, luego 7438.
 * @param {string[]} args argumentos tras `run`
 * @param {NodeJS.ProcessEnv} env
 * @returns {{ detach: boolean, port: number, portExplicit: boolean }}
 */
export function parseRunArgs(args, env) {
  const options = { detach: false, port: envPort(env) ?? DEFAULT_PORT, portExplicit: false };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '-d' || arg === '--detach') {
      options.detach = true;
    } else if (arg === '-p' || arg.startsWith('-p=')) {
      const read = readPortFlag(args, i);
      options.port = read.port;
      options.portExplicit = true;
      i = read.index;
    } else {
      throw new Error(`unknown run argument: ${arg}`);
    }
  }
  if (goTrim(env.ODIN_SOCKET ?? '') !== '') {
    if (options.detach) throw new Error('run -d manages a TCP daemon; unset ODIN_SOCKET');
    if (options.portExplicit) throw new Error('socket transport cannot be combined with an explicit TCP port');
  }
  return options;
}

/**
 * Puerto del nuevo demonio de `restart`: `-p`, luego el del registro detenido, luego
 * `ODIN_PORT`, luego 7438.
 * @param {string[]} args
 * @param {{ port?: number }} record
 * @param {NodeJS.ProcessEnv} env
 */
export function resolveRestartPort(args, record, env) {
  let port = 0;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-p' || args[i].startsWith('-p=')) {
      const read = readPortFlag(args, i);
      port = read.port;
      i = read.index;
    } else {
      throw new Error(`unknown restart argument: ${args[i]}`);
    }
  }
  if (port > 0) return port;
  if (record.port > 0) return record.port;
  return envPort(env) ?? DEFAULT_PORT;
}

/** `vMAYOR.MENOR.PARCHE[-pre]` canónico sin la v ni metadatos de compilación; vacío si no es semver. */
function canonicalSemver(value) {
  const m = /^(0|[1-9]\d*)(?:\.(0|[1-9]\d*))?(?:\.(0|[1-9]\d*))?(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.exec(
    goTrim(value ?? '').replace(/^v/, ''),
  );
  if (!m) return '';
  // La forma corta (vX o vX.Y) no admite prelanzamiento ni metadatos.
  if ((m[2] === undefined || m[3] === undefined) && /[-+]/.test(value)) return '';
  return `${m[1]}.${m[2] ?? 0}.${m[3] ?? 0}${m[4] !== undefined ? `-${m[4]}` : ''}`;
}

/**
 * Desfase de versión entre el servidor que responde y la CLI instalada. Es
 * informativo: nunca prueba identidad ni autoriza reiniciar nada.
 * @param {string} server
 * @param {string} installed
 */
export function daemonVersionStatus(server, installed) {
  const s = canonicalSemver(server);
  const c = canonicalSemver(installed);
  let result = `Versions: server ${s || 'unknown'}; installed CLI ${c || 'unknown'}\n`;
  if (s === '' || c === '') return `${result}Version comparison unavailable.\n`;
  if (s !== c) {
    result += 'Restart pending: server and installed CLI versions differ. Restart the intended server manually using its existing supervisor; `odin restart` manages only the pidfile-tracked daemon.\n';
  }
  return result;
}

/** ¿Confirma `/health` que el PID vivo del registro es este demonio (mismo testigo)? */
function identityConfirmed(record, probe) {
  return probe.status === DAEMON_STATUS.running && record.token !== '' && probe.token === record.token;
}

/**
 * Error si algo escucha en el puerto: lo observa sin adoptarlo ni enviarle señales.
 * @returns {Error|null}
 */
function listenerConflictForProbe(port, probe) {
  if (probe.status === DAEMON_STATUS.notRunning) return null;
  const kind = probe.status === DAEMON_STATUS.running && probe.service === HEALTH_SERVICE ? 'unmanaged Odin listener' : 'unknown listener';
  const pid = listenerOwnerPid(port);
  const owner = pid > 0 ? `observed owning pid ${pid}` : 'owning PID unavailable';
  return new Error(`${kind} on port ${port} (${owner}); not managed by this pidfile; not signaling or adopting it; verify the owner locally and stop it manually if appropriate`);
}

async function listenerConflict(hooks, port) {
  const conflict = listenerConflictForProbe(port, await hooks.probe(port));
  if (conflict) throw conflict;
}

function listenerObservation(port, probe) {
  return listenerConflictForProbe(port, probe)?.message ?? `no listener answered on port ${port}`;
}

/** Puerto a observar cuando no hay demonio registrado. */
const statusPort = (record, env) => resolveRestartPort([], record, env);

/**
 * Borra el registro solo si sigue siendo exactamente el que se trató (mismo PID y
 * testigo): uno publicado mientras tanto por otro arranque no se toca.
 */
function removePidfileIfUnchanged(path, acted) {
  let current;
  try {
    current = readPidfile(path);
  } catch (err) {
    if (err instanceof NoPidfileError) return;
    throw err;
  }
  if (current.pid !== acted.pid || current.token !== acted.token) return;
  removePidfile(path);
}

/**
 * Detiene un proceso con SIGTERM y, si no sale en el plazo, con SIGKILL. Solo se
 * envían señales al PID del registro y nunca al propio proceso.
 * @param {number} pid
 * @param {{ sleep: (ms: number) => Promise<void> }} hooks
 */
export async function stopDaemonProcess(pid, hooks) {
  if (pid === process.pid) throw new Error(`refusing to signal own process (pid ${pid})`);
  const signal = (name) => {
    try {
      process.kill(pid, name);
    } catch (err) {
      if (err.code === 'ESRCH') return false;
      throw new Error(`${name} daemon: ${err.message}`, { cause: err });
    }
    return true;
  };
  const awaitExit = async (timeoutMs) => {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      if (!processAlive(pid)) return true;
      if (Date.now() >= deadline) return !processAlive(pid);
      await hooks.sleep(STOP_POLL_MS);
    }
  };
  if (!signal('SIGTERM') || (await awaitExit(STOP_TERM_GRACE_MS))) return;
  if (!signal('SIGKILL') || (await awaitExit(STOP_KILL_GRACE_MS))) return;
  throw new Error(`daemon (pid ${pid}) did not exit after SIGKILL`);
}

/**
 * Arranca el hijo separado: su propia sesión, sin terminal, con la salida en el log.
 * @returns {{ pid: number, exited: () => boolean }}
 */
function spawnDaemon(port, env, logFd) {
  const child = spawn(process.execPath, [CLI_ENTRY, 'serve', String(port)], {
    detached: true, stdio: ['ignore', logFd, logFd], env, windowsHide: true,
  });
  let exited = false;
  child.on('exit', () => {
    exited = true;
  });
  child.on('error', () => {
    exited = true;
  });
  if (!(child.pid > 0)) throw new Error('start daemon: the daemon process could not be started');
  child.unref();
  return { pid: child.pid, exited: () => exited };
}

/** Últimas `n` líneas de un archivo, para diagnosticar un arranque fallido. */
function tailFile(path, n) {
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (err) {
    return `(no log available: ${err.message})`;
  }
  return text.replace(/\n+$/, '').split('\n').slice(-n).join('\n');
}

/**
 * Rechaza un segundo arranque mientras un demonio vivo y confirmado ocupa el registro.
 * Un registro de un proceso muerto o no confirmado se limpia; uno cuyo puerto está
 * enlazado pero no responde se conserva (puede estar vivo y ocupado).
 */
async function assertDaemonStartable(cli, hooks, dataDir, port) {
  const path = pidfilePath(dataDir);
  let record;
  try {
    record = readPidfile(path);
  } catch (err) {
    if (err instanceof NoPidfileError) return listenerConflict(hooks, port);
    throw err;
  }
  if (!processAlive(record.pid)) {
    removePidfile(path);
    return listenerConflict(hooks, port);
  }
  if (record.token === '') {
    throw new DaemonUnconfirmedError(
      `pid ${record.pid} has a legacy record without a start token; record kept at ${path}; verify the process and stop it manually only if it is the daemon, or remove the record only if stale`,
    );
  }
  const probePort = record.port > 0 ? record.port : port;
  const probe = await hooks.probe(probePort);
  if (identityConfirmed(record, probe)) throw new Error(`already running (pid ${record.pid}) on port ${probePort}; use \`odin stop\` before starting again`);
  if (probe.status === DAEMON_STATUS.unreachable) {
    throw new Error(
      `port ${probePort} is bound but /health did not confirm the daemon (pid ${record.pid} may still be alive); record kept at ${path}; retry when it answers, or verify pid ${record.pid} and stop it manually, or remove ${path} if the record is stale`,
    );
  }
  println(cli, `Clearing unmanaged pidfile (pid ${record.pid} not confirmed as the daemon on port ${probePort})`);
  removePidfile(path);
  return listenerConflict(hooks, port);
}

/**
 * Tras un arranque fallido: termina el hijo (un hijo que tarda no puede quedar huérfano
 * y publicarse después) y borra solo los registros de este arranque.
 */
async function cleanupFailedStart(hooks, child, dataDir, readyPath, token) {
  if (child && !child.exited() && processAlive(child.pid)) {
    try {
      await hooks.stopProcess(child.pid, hooks);
    } catch {
      // de mejor esfuerzo: el error del arranque se informa igual
    }
  }
  if (readRunReadiness(readyPath, token)) rmSync(readyPath, { force: true });
  const path = pidfilePath(dataDir);
  try {
    if (readPidfile(path).token === token) removePidfile(path);
  } catch {
    // sin registro propio que borrar
  }
}

/** Arranca el demonio separado, espera su aviso y muestra PID y puerto (`docker run -d`). */
async function runDetached(cli, config, port) {
  const hooks = hooksOf(cli);
  const { dataDir } = config;
  mkdirSync(dataDir, { recursive: true, mode: 0o755 });
  // Dos arranques podrían pasar la admisión y pisarse el registro: el bloqueo abarca
  // admisión, aviso y limpieza. El demonio lo sobrevive sin retener nada.
  const lock = await acquireStartLock(dataDir, hooks.lockWaitMs, { sleep: hooks.sleep });
  let logFd;
  try {
    await assertDaemonStartable(cli, hooks, dataDir, port);
    const token = randomBytes(16).toString('hex');
    const readyPath = join(dataDir, RUN_READY_NAME);
    rmSync(readyPath, { force: true });
    const log = logPath(dataDir);
    logFd = openLog(log);
    const env = { ...cli.env, [ENV_RUN_READY_FILE]: readyPath, [ENV_RUN_READY_TOKEN]: token };
    const child = hooks.spawn(port, env, logFd);
    const deadline = Date.now() + hooks.readyTimeoutMs;
    while (Date.now() < deadline) {
      const report = readRunReadiness(readyPath, token);
      if (report) {
        rmSync(readyPath, { force: true });
        println(cli, `Started odin daemon: pid ${report.pid} on port ${report.port}`);
        return;
      }
      if (child.exited() || !processAlive(child.pid)) break;
      await hooks.sleep(RUN_READY_POLL_MS);
    }
    await cleanupFailedStart(hooks, child, dataDir, readyPath, token);
    throw new Error(`daemon did not start; recent log lines from ${log}:\n${tailFile(log, 15)}`);
  } finally {
    if (logFd !== undefined) closeSync(logFd);
    lock.release();
  }
}

/**
 * Lógica común de `stop` y `restart`: sin registro no hay nada que parar; uno viejo se
 * limpia; un demonio vivo se confirma por su identidad antes de recibir señales.
 * @returns {Promise<number>} PID del registro (0 si no se pudo leer)
 */
async function stopDaemon(cli, config) {
  const hooks = hooksOf(cli);
  const path = pidfilePath(config.dataDir);
  const lock = await acquireStartLock(config.dataDir, hooks.lockWaitMs, { sleep: hooks.sleep });
  try {
    let record;
    try {
      record = readPidfile(path);
    } catch (err) {
      if (!(err instanceof NoPidfileError)) throw err;
      await listenerConflict(hooks, statusPort({}, cli.env));
      throw new Error('no daemon pidfile; nothing to stop');
    }
    if (!processAlive(record.pid)) {
      removePidfileIfUnchanged(path, record);
      await listenerConflict(hooks, statusPort(record, cli.env));
      println(cli, `Removed stale pidfile (pid ${record.pid} was not running)`);
      return record.pid;
    }
    const probe = await hooks.probe(record.port);
    if (!identityConfirmed(record, probe)) {
      throw new DaemonUnconfirmedError(
        `pid ${record.pid} is alive but not confirmed as the odin daemon on port ${record.port}; not signaling; verify the process and stop it manually only if it is the daemon, or remove ${path} only if the record is stale; listener observation: ${listenerObservation(record.port, probe)}`,
      );
    }
    // Si falla, el registro se conserva: el demonio puede seguir vivo.
    await hooks.stopProcess(record.pid, hooks);
    removePidfileIfUnchanged(path, record);
    println(cli, `Stopped odin daemon (pid ${record.pid})`);
    return record.pid;
  } finally {
    lock.release();
  }
}

/**
 * `odin run [-d] [-p PORT]`: sin `-d` sirve en primer plano exactamente como `serve`;
 * con `-d` arranca el demonio separado.
 * @param {import('../runtime.js').Cli} cli
 * @param {{ dataDir: string }} config
 */
export async function cmdRun(cli, config) {
  let options;
  try {
    options = parseRunArgs(cli.args.slice(1), cli.env);
  } catch (err) {
    return fatal(cli, err);
  }
  if (!options.detach) return serveWith(cli, config, { sessionOwned: false, port: options.port, socketPath: goTrim(cli.env.ODIN_SOCKET ?? '') });
  try {
    await runDetached(cli, config, options.port);
  } catch (err) {
    fatal(cli, err);
  }
}

/**
 * `odin ps`: ¿está arriba el demonio del registro? Lectura, comprobación y limpieza
 * van bajo el bloqueo de arranque para no borrar un registro recién publicado.
 * @param {import('../runtime.js').Cli} cli
 * @param {{ dataDir: string }} config
 */
export async function cmdPs(cli, config) {
  const args = cli.args.slice(1);
  try {
    if (args.length > 0) throw new Error(`unknown ps argument: ${args[0]}`);
    const hooks = hooksOf(cli);
    const path = pidfilePath(config.dataDir);
    const notRunning = async (record) => {
      await listenerConflict(hooks, statusPort(record, cli.env));
      println(cli, 'not running');
      throw new Error('daemon is not running');
    };
    if (!existsSync(path)) return await notRunning({});
    const lock = await acquireStartLock(config.dataDir, hooks.lockWaitMs, { sleep: hooks.sleep });
    try {
      let record;
      try {
        record = readPidfile(path);
      } catch (err) {
        if (err instanceof NoPidfileError) return await notRunning({});
        throw err;
      }
      if (!processAlive(record.pid)) {
        removePidfileIfUnchanged(path, record);
        return await notRunning(record);
      }
      if (record.token === '') {
        println(cli, `unmanaged legacy record (pid ${record.pid}) on port ${record.port}; daemon identity unavailable`);
        throw new DaemonUnconfirmedError('legacy daemon record has no start token; verify the process manually');
      }
      const probe = await hooks.probe(record.port);
      if (identityConfirmed(record, probe)) {
        println(cli, `running (pid ${record.pid}) on port ${record.port}`);
        cli.out(daemonVersionStatus(probe.version, VERSION));
        return undefined;
      }
      println(cli, `unreachable (pid ${record.pid}) on port ${record.port}`);
      throw new Error(`daemon is not answering on port ${record.port}: ${listenerObservation(record.port, probe)}`);
    } finally {
      lock.release();
    }
  } catch (err) {
    return fatal(cli, err);
  }
}

/**
 * `odin stop`: para el demonio del registro con SIGTERM y, si hace falta, SIGKILL.
 * Los argumentos desconocidos se rechazan antes de cualquier acción destructiva.
 * @param {import('../runtime.js').Cli} cli
 * @param {{ dataDir: string }} config
 */
export async function cmdStop(cli, config) {
  const args = cli.args.slice(1);
  try {
    if (args.length > 0) throw new Error(`unknown stop argument: ${args[0]}`);
    await stopDaemon(cli, config);
  } catch (err) {
    fatal(cli, err);
  }
}

/**
 * `odin logs [-f|--follow]`: reproduce el log del demonio y, con `-f`, sigue lo que se
 * añade (hasta Ctrl+C) como `docker logs -f`.
 * @param {import('../runtime.js').Cli} cli
 * @param {{ dataDir: string }} config
 */
export async function cmdLogs(cli, config) {
  let follow = false;
  for (const arg of cli.args.slice(1)) {
    if (arg === '-f' || arg === '--follow') follow = true;
    else return fatal(cli, new Error(`unknown logs argument: ${arg}`));
  }
  const hooks = hooksOf(cli);
  const path = logPath(config.dataDir);
  let fd;
  try {
    fd = openSync(path, 'r');
  } catch (err) {
    return fatal(cli, new Error(err.code === 'ENOENT' ? `no daemon log yet at ${path}` : `open daemon log: ${err.message}`));
  }
  try {
    const buffer = Buffer.alloc(4096);
    let position = 0;
    const drain = () => {
      for (;;) {
        const n = readSync(fd, buffer, 0, buffer.length, position);
        if (n === 0) return;
        position += n;
        cli.out(buffer.subarray(0, n).toString('utf8'));
      }
    };
    drain();
    while (follow && !hooks.signal?.aborted) {
      await hooks.sleep(LOGS_FOLLOW_MS);
      drain();
    }
  } finally {
    closeSync(fd);
  }
  return undefined;
}

/**
 * `odin restart [-p PORT]`: para el demonio vivo con la lógica de `stop` y arranca uno
 * nuevo. Con un registro viejo o ausente, solo arranca. El puerto se resuelve antes de
 * parar nada, para que una errata nunca tumbe un demonio sano.
 * @param {import('../runtime.js').Cli} cli
 * @param {{ dataDir: string }} config
 */
export async function cmdRestart(cli, config) {
  try {
    if (goTrim(cli.env.ODIN_SOCKET ?? '') !== '') throw new Error('restart manages a TCP daemon; unset ODIN_SOCKET');
    let record = null;
    try {
      record = readPidfile(pidfilePath(config.dataDir));
    } catch {
      // sin registro legible: se arranca sin más
    }
    const port = resolveRestartPort(cli.args.slice(1), record ?? {}, cli.env);
    if (record && processAlive(record.pid)) {
      try {
        await stopDaemon(cli, config);
      } catch (err) {
        if (err.code !== 'daemon_unconfirmed' || record.token === '') throw new Error(`stop daemon for restart: ${err.message}`, { cause: err });
        // Un PID vivo no confirmado nunca recibe señales: la admisión limpia su registro.
        println(cli, `Pid ${record.pid} is alive but not confirmed as the daemon; not stopping it`);
      }
    }
    await runDetached(cli, config, port);
  } catch (err) {
    fatal(cli, err);
  }
}
