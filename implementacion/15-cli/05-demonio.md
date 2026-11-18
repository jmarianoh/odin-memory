# 15.5 — El demonio: `run`, `ps`, `stop`, `logs`, `restart`

Desde 0.34.0. Verbos al estilo docker para tener el servidor HTTP en segundo plano sin un supervisor externo. Solo gestionan el demonio **registrado en el archivo de PID** por `odin run -d`: nunca un servidor de sesión propia, nunca otro proceso. No escanean puertos ni matan procesos por nombre. El arranque al iniciar sesión sigue siendo cosa de launchd/systemd.

| Módulo | Contenido |
|---|---|
| `src/daemon/index.js` | Primitivas sin dependencias del almacén ni del servidor: archivo de PID, vida de un proceso, sonda de `/health`, log, bloqueo de arranque y aviso de disponibilidad del hijo |
| `src/cli/commands/daemon.js` | Los cinco verbos, `parseRunArgs`, `resolveRestartPort` y `daemonVersionStatus` |
| `src/cli/commands/serve.js` | `serveWith` (cuerpo común de `serve` y `run` en primer plano) y el modo hijo del demonio (`14-http-api/02-servidor-y-serve.md`) |

## Archivos en el directorio de datos

| Archivo | Contenido |
|---|---|
| `serve.pid` | Registro JSON `{"pid":N,"port":P,"token":"<hex>"}` y salto de línea. Se publica de forma atómica (temporal `.serve-pid-<hex>` con `wx` y 0600, `fsync`, renombrado). `token` ata el registro a un arranque; un registro antiguo sin él sigue siendo legible |
| `serve.log` | Salida estándar y de error del demonio (solo se añade; 0600). No se rota |
| `serve.lock` | Bloqueo de arranque (abajo). Nunca hay que borrarlo |
| `.serve-ready.json` | Aviso del hijo al padre: `{"token","pid","port"}` (0600). El padre lo borra al leerlo |

## Primitivas (`src/daemon/index.js`)

- `PIDFILE_NAME = 'serve.pid'`, `LOG_NAME = 'serve.log'`, `START_LOCK_NAME = 'serve.lock'`, `RUN_READY_NAME = '.serve-ready.json'`, `HEALTH_SERVICE = 'odin-memory'`, `ENV_RUN_READY_FILE = 'ODIN_RUN_READY_FILE'`, `ENV_RUN_READY_TOKEN = 'ODIN_RUN_READY_TOKEN'`, `DAEMON_STATUS = { running, notRunning: 'not_running', unreachable }`. Rutas: `pidfilePath(dir)`, `logPath(dir)`, `startLockPath(dir)`.
- PID válido: entero en `1..2^31-1` (un `pid_t` mayor se truncaría en el núcleo; 0 y negativos designan grupos).
- `writePidfile(path, { pid, port, token? })`: PID inválido → `daemon: invalid pid <n>`; puerto negativo o no entero → `daemon: invalid port <n>`; un fallo de E/S → `daemon: publish pidfile: <causa>` (el temporal se borra).
- `readPidfile(path)` → `{ pid, port, token }` (`port` 0 y `token` `''` si faltan). Sin archivo → `NoPidfileError` (`code: 'no_pidfile'`, `no pidfile: <ruta>`); otro error de lectura → `daemon: read pidfile: <causa>`; JSON ilegible, PID inválido, puerto negativo o testigo que no es texto → `daemon: parse pidfile <ruta>: invalid record "<contenido recortado>"`.
- `removePidfile(path)`: borra; que no exista no es error.
- `processAlive(pid)`: `process.kill(pid, 0)`; `EPERM` también cuenta como vivo; PID inválido → `false`.
- `openLog(path)` → descriptor en modo `a` con 0600 (`daemon: open daemon log: <causa>`).
- `probeDaemon(port, { timeoutMs = 1000, fetch })` → `{ status, port, token, version, service, error? }`. `GET http://127.0.0.1:<port>/health` con `redirect: 'manual'` (solo el puerto elegido puede probar su ocupación) y `AbortSignal.timeout`. Conexión rechazada (`ECONNREFUSED`) → `not_running`; otro fallo o un estado fuera de 2xx → `unreachable`. Con 2xx → `running`; si el cuerpo (hasta 1 MiB) es un objeto JSON: `token = daemon_token` si es texto, y solo cuando `service === 'odin-memory'`, `service` y `version` (texto). `token`, `version` y `service` son `''` en cualquier otro caso. La versión y el servicio son metadatos: nunca autorizan una señal.
- `listenerOwnerPid(port)` → `0` (no disponible en esta implementación; solo enriquece el diagnóstico).
- `acquireStartLock(dataDir, waitMs, { sleep })` → `{ release() }`. Crea `serve.lock` (0600) si falta y toma un bloqueo exclusivo de SQLite: `new DatabaseSync(ruta, { timeout: 0 })` + `BEGIN EXCLUSIVE`. Como `flock`, el sistema lo libera al morir quien lo tiene, así que un arranque caído nunca bloquea el directorio; dos conexiones del mismo proceso también se excluyen. `SQLITE_BUSY` (5) reintenta cada 50 ms hasta `waitMs`; vencido → `StartLockHeldError` (`code: 'start_lock_held'`): `daemon: another start is in progress on this data directory (lock file <ruta>); wait for or inspect the active starter: the kernel releases the lock when its holder dies, so a leftover lock file never needs removal` (nunca se aconseja borrarlo: otro arranque podría bloquear otro inodo). Otro error → `daemon: lock <ruta>: <causa>`. `release()` hace `ROLLBACK` y cierra; es idempotente.
- `writeRunReadiness(dataDir, readyPath, token, address, pid = process.pid)`: la dirección debe ser TCP (`address.port > 0`; si no, `daemon listener is not TCP: <dirección>`); publica `serve.pid` con `{ pid, port, token }` y escribe el aviso (`write readiness record: <causa>`).
- `readRunReadiness(path, token)` → el aviso solo si lleva ese testigo y `pid`/`port` positivos; cualquier otra cosa (ausente, ilegible, de otro arranque) → `null`.

## `odin run [-d] [-p PORT]`

`parseRunArgs(args, env)` → `{ detach, port, portExplicit }`. Puerto: `-p PORT` o `-p=PORT`, luego `ODIN_PORT` (recortado, 1–65535), luego 7438. `-d`/`--detach`. Un puerto se valida como `strconv.ParseUint(v, 10, 16)` distinto de cero: `-p` sin valor → `-p requires a port`; otro valor → `-p requires a port between 1 and 65535, got "<valor>"`. Otro argumento → `unknown run argument: <arg>`. Con `ODIN_SOCKET` (recortado, no vacío): con `-d` → `run -d manages a TCP daemon; unset ODIN_SOCKET`; con puerto explícito → `socket transport cannot be combined with an explicit TCP port`. Todos los errores: `odin: <mensaje>`, código 1.

Sin `-d`: `serveWith(cli, config, { sessionOwned: false, port, socketPath: ODIN_SOCKET })`, exactamente como `serve`.

Con `-d` (`runDetached`):

1. Crea el directorio de datos y toma el bloqueo de arranque (espera hasta 20 s). El bloqueo abarca admisión, aviso y limpieza; el demonio lo sobrevive sin retener nada.
2. **Admisión** (`assertDaemonStartable`):
   - Sin registro: comprueba el puerto pedido (abajo, «Listener ajeno»).
   - PID muerto: borra el registro y comprueba el puerto.
   - Registro sin testigo con PID vivo: `pid <n> has a legacy record without a start token; record kept at <ruta>; verify the process and stop it manually only if it is the daemon, or remove the record only if stale: daemon pid not confirmed`.
   - Sonda del puerto del registro (o el pedido si es 0): identidad confirmada (`running` y mismo testigo) → `already running (pid <n>) on port <p>; use \`odin stop\` before starting again`; `unreachable` → se conserva el registro: `port <p> is bound but /health did not confirm the daemon (pid <n> may still be alive); record kept at <ruta>; retry when it answers, or verify pid <n> and stop it manually, or remove <ruta> if the record is stale`. Cualquier otro caso (nadie escucha o responde otro testigo): imprime `Clearing unmanaged pidfile (pid <n> not confirmed as the daemon on port <p>)`, borra el registro y comprueba el puerto pedido.
3. Testigo: 16 bytes aleatorios en hexadecimal. Borra un aviso viejo, abre `serve.log` y lanza el hijo: `process.execPath <bin/odin.js> serve <puerto>` con `detached: true` (sesión propia, sin terminal), `windowsHide`, entrada ignorada y salida/error al log, el entorno de la CLI más `ODIN_RUN_READY_FILE` y `ODIN_RUN_READY_TOKEN`; `unref()`.
4. Espera hasta 15 s, sondeando cada 100 ms, un aviso con su testigo: lo borra, imprime `Started odin daemon: pid <pid> on port <puerto>` y termina con 0. Si el hijo sale antes (evento `exit`) o su PID muere, deja de esperar.
5. **Arranque fallido**: termina y espera al hijo si sigue vivo (la misma parada que `stop`, para que un hijo lento no quede huérfano y se publique después), borra el aviso solo si es de este arranque y `serve.pid` solo si lleva este testigo, y falla con `daemon did not start; recent log lines from <ruta del log>:\n<últimas 15 líneas>` (o `(no log available: <causa>)`).

### Listener ajeno

`listenerConflict(puerto)`: sondea el puerto; si nadie escucha, nada. Si algo responde: `<tipo> on port <p> (<dueño>); not managed by this pidfile; not signaling or adopting it; verify the owner locally and stop it manually if appropriate`, con tipo `unmanaged Odin listener` (responde `running` y `service` = `odin-memory`) o `unknown listener`, y dueño `observed owning pid <n>` o `owning PID unavailable`. Nunca se envía una señal a ese proceso ni se adopta. `listenerObservation` usa el mismo texto o `no listener answered on port <p>`.

## `odin ps`

Un argumento → `unknown ps argument: <arg>`. Sin `serve.pid`: comprueba el puerto de estado (el de `resolveRestartPort([], {}, env)`), imprime `not running` y falla con `daemon is not running`. Con registro, bajo el bloqueo de arranque (para no borrar un registro recién publicado):

- PID muerto: borra el registro si no cambió (mismo PID y testigo), comprueba el puerto del registro, `not running` y el mismo error.
- Sin testigo: `unmanaged legacy record (pid <n>) on port <p>; daemon identity unavailable` y `legacy daemon record has no start token; verify the process manually: daemon pid not confirmed`.
- Identidad confirmada: `running (pid <n>) on port <p>` y `daemonVersionStatus(versión del servidor, VERSION)`; código 0.
- Si no: `unreachable (pid <n>) on port <p>` y `daemon is not answering on port <p>: <observación>`.

## `odin stop`

Un argumento → `unknown stop argument: <arg>` antes de cualquier acción. `stopDaemon` (también la usa `restart`), bajo el bloqueo de arranque:

- Sin registro: comprueba el puerto de estado y falla con `no daemon pidfile; nothing to stop`.
- PID muerto: borra el registro si no cambió, comprueba el puerto, `Removed stale pidfile (pid <n> was not running)`; código 0.
- Identidad no confirmada: **nunca** envía señales: `pid <n> is alive but not confirmed as the odin daemon on port <p>; not signaling; verify the process and stop it manually only if it is the daemon, or remove <ruta> only if the record is stale; listener observation: <observación>: daemon pid not confirmed` (`code: 'daemon_unconfirmed'`).
- Confirmada: `stopDaemonProcess(pid)` y, si sale bien, borra el registro si no cambió e imprime `Stopped odin daemon (pid <n>)`. Si falla, el registro se conserva.

`stopDaemonProcess(pid)`: nunca el propio proceso (`refusing to signal own process (pid <n>)`). `SIGTERM` y espera hasta 10 s (sondeo cada 100 ms con `processAlive`); luego `SIGKILL` y hasta 5 s; si sigue vivo, `daemon (pid <n>) did not exit after SIGKILL`. `ESRCH` al enviar cuenta como proceso ya terminado; otro error → `SIGTERM daemon: <causa>` / `SIGKILL daemon: <causa>`. En Windows `SIGTERM` ya termina el proceso de forma forzada.

## `odin logs [-f|--follow]`

Otro argumento → `unknown logs argument: <arg>`. Sin log → `no daemon log yet at <ruta>`. Reproduce el log entero en la salida estándar; con `-f` sigue leyendo lo que se añade cada 100 ms desde la última posición, hasta Ctrl+C.

## `odin restart [-p PORT]`

1. `ODIN_SOCKET` no vacío → `restart manages a TCP daemon; unset ODIN_SOCKET` (antes de parar nada).
2. Lee el registro (si se puede) y resuelve el puerto **antes de parar nada**, para que una errata nunca tumbe un demonio sano: `resolveRestartPort(args, registro, env)`: `-p`/`-p=` (mismas reglas que `run`), luego el puerto del registro si es positivo, luego `ODIN_PORT`, luego 7438. Otro argumento → `unknown restart argument: <arg>`.
3. Con registro de un PID vivo: `stopDaemon`. Si falla por identidad no confirmada **y** el registro tenía testigo, imprime `Pid <n> is alive but not confirmed as the daemon; not stopping it` y sigue (la admisión limpiará el registro); cualquier otro fallo → `stop daemon for restart: <causa>`.
4. `runDetached` en el puerto resuelto.

## Desfase de versión: `daemonVersionStatus(servidor, instalada)`

Informativo: nunca prueba identidad ni autoriza reiniciar. Cada versión se canonicaliza como `semver.Canonical` de Go sin la `v`: quita una `v` inicial, exige `MAYOR[.MENOR[.PARCHE]][-pre][+build]` sin ceros a la izquierda (la forma corta no admite `-pre` ni `+build`), completa menor y parche con 0 y descarta los metadatos de compilación; lo demás es desconocido. Texto: `Versions: server <s|unknown>; installed CLI <c|unknown>\n`; si alguna es desconocida, `Version comparison unavailable.\n`; si difieren, `Restart pending: server and installed CLI versions differ. Restart the intended server manually using its existing supervisor; \`odin restart\` manages only the pidfile-tracked daemon.\n`. Lo usan `odin ps` y `odin cloud status` (`30-cloud/01-cliente.md`).

## Ganchos de prueba (`Cli.daemon`)

`run(args, { daemon: { probe, spawn, stopProcess, sleep, signal, readyTimeoutMs, lockWaitMs } })`: `probe(port)` sustituye a la sonda; `spawn(port, env, logFd)` → `{ pid, exited() }` al lanzamiento del hijo; `stopProcess(pid, hooks)` a la parada; `sleep(ms)` a las esperas; `signal` (un `AbortSignal`) corta `logs -f`; `readyTimeoutMs` y `lockWaitMs`, a los plazos de 15 s y 20 s.

## No incluido

- El dueño de un puerto (`GetExtendedTcpTable` en Windows): `listenerOwnerPid` siempre devuelve 0.
- `CREATE_BREAKAWAY_FROM_JOB` en Windows: el hijo se lanza con `detached` y `windowsHide`, sin salir del objeto de trabajo de la sesión que lo crea.

## Pruebas

`test/unit/cli/daemon.test.js`: funciones puras, archivo de PID, bloqueo, aviso, `/health` con testigo, un ciclo real `run -d`/`ps`/`logs`/`stop`/`restart` contra un hijo de verdad, registros viejos y antiguos, listeners ajenos, `logs -f`, arranque fallido y `serve` con el puerto ya ocupado por la misma instancia.
