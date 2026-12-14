import { randomBytes } from 'node:crypto';
import { closeSync, fsyncSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { fsErrorText } from '../runtime/fs-error.js';

/**
 * Piezas del servidor en segundo plano que comparten los comandos `run`, `ps`, `stop`, `logs` y `restart`: archivo de
 * proceso, sonda de `/health` y bloqueo de arranque. No abren el almacén.
 */

const SERVICE_NAME = 'odin-memory';
export const DAEMON_PROBE_TIMEOUT_MS = 1000;

export const pidfilePath = (dataDir) => join(dataDir, 'serve.pid');
export const logPath = (dataDir) => join(dataDir, 'serve.log');
export const readyPath = (dataDir) => join(dataDir, '.serve-ready.json');
export const startLockPath = (dataDir) => join(dataDir, 'serve.lock');

// ─── Archivo de proceso ─────────────────────────────────────────────────────

// Un identificador mayor se truncaría en la llamada al sistema y podría señalar a un grupo de procesos.
const MAX_PID = 2 ** 31 - 1;
const validPid = (pid) => Number.isInteger(pid) && pid > 0 && pid <= MAX_PID;

/**
 * Proceso, puerto y token de arranque del servidor en segundo plano.
 * @typedef {{ pid: number, port: number, token: string }} PidRecord
 */

/** Escribe `data` con permisos 0600 en un temporal y lo renombra: nadie lee un registro a medias. */
export function writeRecord(path, data) {
  const temporary = join(dirname(path), `.serve-${randomBytes(6).toString('hex')}`);
  try {
    const fd = openSync(temporary, 'wx', 0o600);
    try {
      writeFileSync(fd, `${JSON.stringify(data)}\n`);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(temporary, path);
  } catch (err) {
    rmSync(temporary, { force: true });
    throw new Error(`daemon: write ${path}: ${err.message}`, { cause: err });
  }
}

/**
 * Registro guardado, o `null` si no hay archivo.
 * @param {string} path
 * @returns {PidRecord|null}
 * @throws {Error} si el contenido no es un registro válido
 */
export function readPidfile(path) {
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw new Error(`daemon: read pidfile: ${fsErrorText(err, path)}`, { cause: err });
  }
  let record;
  try {
    record = JSON.parse(text);
  } catch {
    record = null;
  }
  const port = record?.port ?? 0;
  const token = record?.token ?? '';
  if (!validPid(record?.pid) || !Number.isInteger(port) || port < 0 || port > 65535 || typeof token !== 'string') {
    throw new Error(`daemon: parse pidfile ${path}: invalid record ${JSON.stringify(text.trim())}`);
  }
  return { pid: record.pid, port, token };
}

export const removePidfile = (path) => rmSync(path, { force: true });

/**
 * Borra el archivo solo si conserva el registro sobre el que se actuó: un arranque
 * simultáneo puede haber publicado ya el de otro servidor.
 */
export function removePidfileIfUnchanged(path, acted) {
  const current = readPidfile(path);
  if (current?.pid === acted.pid && current.token === acted.token) removePidfile(path);
}

/** ¿Existe el proceso? Un error de permisos también demuestra que existe. */
export function processAlive(pid) {
  if (!validPid(pid)) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

// ─── Sonda ──────────────────────────────────────────────────────────────────

/**
 * Resultado de preguntar a `/health`. `running`: respondió 2xx; `not_running`: nadie escucha; `unreachable`: algo
 * escucha pero no responde bien. `token` es la identidad del servidor; `version` y `service` son solo informativos.
 * @typedef {{ status: 'running'|'not_running'|'unreachable', port: number, token: string, version: string, service: string, error?: Error }} ProbeResult
 */

/**
 * @param {number} port
 * @param {{ fetch?: typeof fetch, timeoutMs?: number }} [options]
 * @returns {Promise<ProbeResult>}
 */
export async function probeLocalDaemon(port, { fetch: fetchFn = globalThis.fetch, timeoutMs = DAEMON_PROBE_TIMEOUT_MS } = {}) {
  const result = { status: 'unreachable', port, token: '', version: '', service: '' };
  try {
    // Sin seguir redirecciones: la identidad la da este puerto, no otro servidor al que remita.
    const response = await fetchFn(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(timeoutMs), redirect: 'manual' });
    const body = await response.text();
    if (response.status < 200 || response.status >= 300) return result;
    result.status = 'running';
    let health = null;
    try {
      health = JSON.parse(body);
    } catch {
      // otro servicio: sin identidad
    }
    const text = (value) => (typeof value === 'string' ? value : '');
    result.token = text(health?.daemon_token);
    if (health?.service === SERVICE_NAME) {
      result.service = SERVICE_NAME;
      result.version = text(health.version);
    }
    return result;
  } catch (err) {
    const code = err?.cause?.code ?? err?.code;
    return { ...result, status: code === 'ECONNREFUSED' ? 'not_running' : 'unreachable', error: err };
  }
}

/** ¿Es el proceso del registro el servidor que respondió? Sin el mismo token no se le puede enviar ninguna señal. */
export const identityConfirmed = (record, probe) => probe.status === 'running' && record.token !== '' && probe.token === record.token;

// ─── Bloqueo de arranque ────────────────────────────────────────────────────

const LOCK_RETRY_MS = 50;

/**
 * Toma el bloqueo de arranque del directorio de datos, esperando hasta `waitMs`.
 * Node no expone `flock`: se usa el bloqueo exclusivo de SQLite sobre un archivo
 * vacío, que el sistema suelta si el proceso muere.
 * @param {string} dataDir
 * @param {number} waitMs
 * @returns {Promise<() => void>} función que suelta el bloqueo
 */
export async function acquireStartLock(dataDir, waitMs) {
  const path = startLockPath(dataDir);
  let db;
  try {
    closeSync(openSync(path, 'a', 0o600));
    db = new DatabaseSync(path);
  } catch (err) {
    throw new Error(`daemon: open start lock: ${fsErrorText(err, path)}`, { cause: err });
  }
  const deadline = Date.now() + waitMs;
  for (;;) {
    try {
      db.exec('BEGIN EXCLUSIVE');
      return () => {
        if (db.isOpen) db.close();
      };
    } catch (err) {
      if (err.errcode !== 5) { // SQLITE_BUSY
        db.close();
        throw new Error(`daemon: lock ${path}: ${err.message}`, { cause: err });
      }
      if (Date.now() >= deadline) {
        db.close();
        // No se aconseja borrar el archivo: otro arranque podría bloquear uno distinto y saltarse este.
        throw new Error(`daemon: another start is in progress on this data directory (lock file ${path}); wait for or inspect the active starter: the lock is released when its holder dies, so a leftover lock file never needs removal`);
      }
      await sleep(LOCK_RETRY_MS);
    }
  }
}

// ─── Versiones ──────────────────────────────────────────────────────────────

/** Versión sin prefijo `v` ni metadatos de compilación; `''` si no es `X.Y.Z[-pre]`. */
const releaseOf = (value) => /^v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)(?:\+.*)?$/.exec(value.trim())?.[1] ?? '';

/** Compara la versión del servidor en marcha con la de la CLI. Informa de un reinicio pendiente; no autoriza nada. */
export function daemonVersionStatus(server, installed) {
  const [running, current] = [releaseOf(server), releaseOf(installed)];
  const line = `Versions: server ${running || 'unknown'}; installed CLI ${current || 'unknown'}\n`;
  if (running === '' || current === '') return `${line}Version comparison unavailable.\n`;
  if (running === current) return line;
  return `${line}Restart pending: server and installed CLI versions differ. Restart the intended server manually using its existing supervisor; \`odin restart\` manages only the pidfile-tracked daemon.\n`;
}
