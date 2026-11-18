// Primitivas del ciclo de vida del demonio local (`odin run -d` y sus verbos): el
// archivo de PID, la sonda de salud, el log del demonio y el bloqueo de arranque.
// No depende del almacén ni del servidor: los comandos inspeccionan el demonio sin
// abrir la base de datos.
import { closeSync, openSync, readFileSync, renameSync, rmSync, writeSync, fsyncSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** Archivo de PID dentro del directorio de datos. */
export const PIDFILE_NAME = 'serve.pid';
/** Log del demonio dentro del directorio de datos. */
export const LOG_NAME = 'serve.log';
/** Bloqueo de arranque dentro del directorio de datos. */
export const START_LOCK_NAME = 'serve.lock';
/** Nombre de servicio que anuncia `/health` de odin. */
export const HEALTH_SERVICE = 'odin-memory';

/** Estados de la sonda del demonio. */
export const DAEMON_STATUS = Object.freeze({ running: 'running', notRunning: 'not_running', unreachable: 'unreachable' });

/** Un `pid_t` de Unix es un entero de 32 bits con signo: un PID mayor se trunca en las llamadas al núcleo. */
const MAX_PID = 2 ** 31 - 1;
const START_LOCK_RETRY_MS = 50;
const SQLITE_BUSY = 5;

/** No hay archivo de PID: no consta ningún arranque. */
export class NoPidfileError extends Error {
  /** @param {string} path */
  constructor(path) {
    super(`no pidfile: ${path}`);
    this.name = 'NoPidfileError';
    this.code = 'no_pidfile';
  }
}

/** Otro arranque tiene el bloqueo del directorio de datos. */
export class StartLockHeldError extends Error {
  /** @param {string} path */
  constructor(path) {
    // Nunca se aconseja borrar el archivo: otro arranque podría bloquear un inodo distinto.
    super(
      `daemon: another start is in progress on this data directory (lock file ${path}); wait for or inspect the active starter: `
        + 'the kernel releases the lock when its holder dies, so a leftover lock file never needs removal',
    );
    this.name = 'StartLockHeldError';
    this.code = 'start_lock_held';
  }
}

/**
 * @typedef {object} PidRecord
 * @property {number} pid
 * @property {number} port
 * @property {string} [token] testigo del arranque; los registros antiguos no lo tienen
 */

/** @param {string} dataDir */
export const pidfilePath = (dataDir) => join(dataDir, PIDFILE_NAME);
/** @param {string} dataDir */
export const logPath = (dataDir) => join(dataDir, LOG_NAME);
/** @param {string} dataDir */
export const startLockPath = (dataDir) => join(dataDir, START_LOCK_NAME);

const validPid = (pid) => Number.isInteger(pid) && pid > 0 && pid <= MAX_PID;

/**
 * Escribe el registro de forma atómica (temporal + renombrado), reemplazando uno viejo.
 * @param {string} path
 * @param {PidRecord} record
 */
export function writePidfile(path, record) {
  if (!validPid(record.pid)) throw new Error(`daemon: invalid pid ${record.pid}`);
  if (!Number.isInteger(record.port) || record.port < 0) throw new Error(`daemon: invalid port ${record.port}`);
  const temporary = join(path, '..', `.serve-pid-${randomBytes(6).toString('hex')}`);
  const body = { pid: record.pid, port: record.port };
  if (record.token) body.token = record.token;
  let fd;
  try {
    fd = openSync(temporary, 'wx', 0o600);
    writeSync(fd, `${JSON.stringify(body)}\n`);
    fsyncSync(fd);
    closeSync(fd);
    fd = undefined;
    renameSync(temporary, path);
  } catch (err) {
    if (fd !== undefined) closeSync(fd);
    rmSync(temporary, { force: true });
    throw new Error(`daemon: publish pidfile: ${err.message}`, { cause: err });
  }
}

/**
 * Lee el registro. Sin archivo lanza `NoPidfileError`; uno malformado, un error de análisis.
 * @param {string} path
 * @returns {PidRecord}
 */
export function readPidfile(path) {
  let data;
  try {
    data = readFileSync(path, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') throw new NoPidfileError(path);
    throw new Error(`daemon: read pidfile: ${err.message}`, { cause: err });
  }
  let record;
  try {
    record = JSON.parse(data);
  } catch {
    record = null;
  }
  const port = record?.port ?? 0;
  const token = record?.token ?? '';
  if (record === null || typeof record !== 'object' || !validPid(record.pid) || !Number.isInteger(port) || port < 0 || typeof token !== 'string') {
    throw new Error(`daemon: parse pidfile ${path}: invalid record ${JSON.stringify(data.trim())}`);
  }
  return { pid: record.pid, port, token };
}

/** Borra el registro; que ya no exista no es un error. @param {string} path */
export function removePidfile(path) {
  rmSync(path, { force: true });
}

/**
 * ¿Pertenece el PID a un proceso vivo? Un error de permisos también prueba que existe.
 * PID 0 y negativos designan grupos de procesos y se rechazan.
 * @param {number} pid
 */
export function processAlive(pid) {
  if (!validPid(pid)) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

/**
 * Abre el log del demonio para añadir (lo crea con permisos 0600).
 * @param {string} path
 * @returns {number} descriptor
 */
export function openLog(path) {
  try {
    return openSync(path, 'a', 0o600);
  } catch (err) {
    throw new Error(`daemon: open daemon log: ${err.message}`, { cause: err });
  }
}

/**
 * @typedef {object} ProbeResult
 * @property {'running'|'not_running'|'unreachable'} status
 * @property {number} port
 * @property {string} token testigo del demonio que respondió (vacío si no es un demonio)
 * @property {string} version versión anunciada por un `/health` de odin (metadato, no identidad)
 * @property {string} service servicio validado (diagnóstico, nunca autoriza señales)
 * @property {Error} [error]
 */

/**
 * GET acotado a `/health` en 127.0.0.1. Conexión rechazada → `not_running`; cualquier
 * otra cosa que no sea un 2xx (tiempo agotado, otro estado) → `unreachable`. No sigue
 * redirecciones: solo el puerto elegido puede probar su ocupación e identidad.
 * @param {number} port
 * @param {{ timeoutMs?: number, fetch?: typeof fetch }} [options]
 * @returns {Promise<ProbeResult>}
 */
export async function probeDaemon(port, { timeoutMs = 1000, fetch: fetchFn = globalThis.fetch } = {}) {
  const base = { port, token: '', version: '', service: '' };
  let response;
  try {
    response = await fetchFn(`http://127.0.0.1:${port}/health`, { redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    const code = err?.cause?.code ?? err?.code;
    return { ...base, status: code === 'ECONNREFUSED' ? DAEMON_STATUS.notRunning : DAEMON_STATUS.unreachable, error: err };
  }
  let health = null;
  try {
    const text = await response.text();
    if (text.length <= 1 << 20) health = JSON.parse(text);
  } catch {
    // un cuerpo que no es el JSON esperado clasifica solo por el estado
  }
  if (response.status < 200 || response.status >= 300) return { ...base, status: DAEMON_STATUS.unreachable };
  const result = { ...base, status: DAEMON_STATUS.running };
  if (health !== null && typeof health === 'object') {
    if (typeof health.daemon_token === 'string') result.token = health.daemon_token;
    if (health.service === HEALTH_SERVICE) {
      result.service = HEALTH_SERVICE;
      if (typeof health.version === 'string') result.version = health.version;
    }
  }
  return result;
}

/**
 * PID dueño de un puerto que escucha. No está disponible en esta implementación:
 * nunca autoriza una señal y solo enriquece el diagnóstico.
 * @param {number} _port
 * @returns {number} 0 = no disponible
 */
export function listenerOwnerPid(_port) {
  return 0;
}

/**
 * Bloqueo exclusivo de arranque por directorio de datos. Es un bloqueo de SQLite
 * sobre `serve.lock`: el sistema lo libera al morir quien lo tiene, así que un
 * arranque caído nunca bloquea el directorio. Espera hasta `waitMs` a que termine
 * otro arranque antes de fallar con `StartLockHeldError`.
 * @param {string} dataDir
 * @param {number} waitMs
 * @param {{ sleep?: (ms: number) => Promise<void> }} [options]
 * @returns {Promise<{ release: () => void }>}
 */
export async function acquireStartLock(dataDir, waitMs, { sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const path = startLockPath(dataDir);
  try {
    closeSync(openSync(path, 'a', 0o600));
  } catch (err) {
    throw new Error(`daemon: open start lock ${path}: ${err.message}`, { cause: err });
  }
  const deadline = Date.now() + waitMs;
  for (;;) {
    let db;
    try {
      db = new DatabaseSync(path, { timeout: 0 });
      db.exec('BEGIN EXCLUSIVE');
      let held = db;
      return {
        release() {
          if (!held) return;
          const current = held;
          held = null;
          try {
            current.exec('ROLLBACK');
          } finally {
            current.close();
          }
        },
      };
    } catch (err) {
      try {
        db?.close();
      } catch {
        // cerrar es de mejor esfuerzo
      }
      if (err.errcode !== SQLITE_BUSY) throw new Error(`daemon: lock ${path}: ${err.message}`, { cause: err });
      if (Date.now() >= deadline) throw new StartLockHeldError(path);
      await sleep(START_LOCK_RETRY_MS);
    }
  }
}

// ─── Aviso de disponibilidad del hijo ────────────────────────────────────────

/** Archivo del aviso de disponibilidad que escribe el hijo de `run -d` al enlazar. */
export const RUN_READY_NAME = '.serve-ready.json';
/** Variables con las que `run -d` pide el aviso a su hijo. */
export const ENV_RUN_READY_FILE = 'ODIN_RUN_READY_FILE';
export const ENV_RUN_READY_TOKEN = 'ODIN_RUN_READY_TOKEN';

/**
 * Publica el archivo de PID y el aviso para el padre una vez enlazado el listener.
 * Lo ejecuta el hijo como `onReady` del servidor: un error aborta el arranque para
 * que un demonio a medio arrancar nunca informe de éxito.
 * @param {string} dataDir
 * @param {string} readyPath
 * @param {string} token
 * @param {import('node:net').AddressInfo | string} address
 * @param {number} [pid]
 */
export function writeRunReadiness(dataDir, readyPath, token, address, pid = process.pid) {
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  if (!(port > 0)) throw new Error(`daemon listener is not TCP: ${typeof address === 'string' ? address : JSON.stringify(address)}`);
  writePidfile(pidfilePath(dataDir), { pid, port, token });
  try {
    const fd = openSync(readyPath, 'w', 0o600);
    try {
      writeSync(fd, JSON.stringify({ token, pid, port }));
    } finally {
      closeSync(fd);
    }
  } catch (err) {
    throw new Error(`write readiness record: ${err.message}`, { cause: err });
  }
}

/**
 * Aviso de disponibilidad, solo si lleva el testigo de este arranque; cualquier otra
 * cosa (incluido un aviso viejo) cuenta como «aún no listo» y devuelve `null`.
 * @param {string} path
 * @param {string} token
 * @returns {{ token: string, pid: number, port: number }|null}
 */
export function readRunReadiness(path, token) {
  try {
    const report = JSON.parse(readFileSync(path, 'utf8'));
    if (report?.token !== token || !(report.pid > 0) || !(report.port > 0)) return null;
    return report;
  } catch {
    return null;
  }
}
