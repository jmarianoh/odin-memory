# 24 — Servidor en segundo plano

## Qué cubre este capítulo

La spec 0.34.0 añade `odin run`, `ps`, `stop`, `logs` y `restart`: arrancan `odin serve` separado de la terminal y lo gestionan por un archivo de proceso. No buscan procesos ni puertos, no se registran como servicio del sistema y no abren el almacén (salvo `run` sin `-d`, que sirve en primer plano).

| Pieza | Dónde |
|---|---|
| Archivo de proceso, sonda, bloqueo de arranque, comparación de versiones | `src/daemon/index.js` |
| Los cinco comandos y el lado hijo (`daemonChild`) | `src/cli/commands/daemon.js` |
| Cuerpo común con `odin serve` (`serveWith`) | `src/cli/commands/serve.js` (`14-http-api/02-servidor-y-serve.md`) |

**Regla de seguridad**: solo se envía una señal a un proceso si `GET /health` de su puerto devuelve **el mismo token** que guarda `serve.pid`. Un identificador de proceso vivo no prueba nada (el sistema los reutiliza). Nunca se adopta ni se detiene un servidor ajeno, y nunca se señala al propio proceso.

## Archivos (en el directorio de datos)

| Archivo | Función | Contenido |
|---|---|---|
| `serve.pid` | `pidfilePath` | `{"pid","port","token"}` + salto de línea, permisos `0600` |
| `serve.log` | `logPath` | Salida estándar y de error del servidor; se abre en modo añadir (`0600`). No rota |
| `.serve-ready.json` | `readyPath` | Aviso de disponibilidad del hijo al padre; mismo registro. Se borra al leerlo |
| `serve.lock` | `startLockPath` | Bloqueo de arranque; permanece vacío |

## `src/daemon/index.js`

- `writeRecord(ruta, datos)`: temporal `.serve-<12 hex>` con `wx` y `0600`, `fsync` y renombrado. Un fallo borra el temporal y lanza `daemon: write <ruta>: <causa>`.
- `readPidfile(ruta)` → `{ pid, port, token }` o `null` si no existe. `pid` entero entre 1 y 2³¹−1 (uno mayor podría truncarse y señalar a un grupo de procesos), `port` entero 0–65535 (ausente = 0), `token` cadena (ausente = `''`: registro heredado). Si no: `daemon: parse pidfile <ruta>: invalid record <texto>`. Error de lectura: `daemon: read pidfile: <causa>`.
- `removePidfile(ruta)`; `removePidfileIfUnchanged(ruta, registro)`: borra solo si conserva el mismo `pid` y `token`.
- `processAlive(pid)`: señal 0; `EPERM` también demuestra que existe.
- `probeLocalDaemon(puerto, { fetch, timeoutMs = DAEMON_PROBE_TIMEOUT_MS })` (1000 ms) → `{ status, port, token, version, service, error? }`. `GET http://127.0.0.1:<puerto>/health` **sin seguir redirecciones**. `running`: respuesta 2xx (`token` = `daemon_token`; `service` y `version` solo si `service` es `odin-memory`); `not_running`: conexión rechazada; `unreachable`: cualquier otra cosa.
- `identityConfirmed(registro, sonda)`: `running`, token del registro no vacío e igual al de la sonda.
- `acquireStartLock(dataDir, esperaMs)` → función que lo suelta. Node no expone `flock`: se toma `BEGIN EXCLUSIVE` con `node:sqlite` sobre `serve.lock`; el sistema lo suelta si el proceso muere. Reintenta cada 50 ms ante `SQLITE_BUSY`; al agotarse: `daemon: another start is in progress on this data directory (lock file <ruta>); wait for or inspect the active starter: the lock is released when its holder dies, so a leftover lock file never needs removal`. Otros errores: `daemon: open start lock: <causa>`, `daemon: lock <ruta>: <causa>`.
- `daemonVersionStatus(servidor, instalada)`: `Versions: server <v|unknown>; installed CLI <v|unknown>\n`. Se comparan `X.Y.Z[-pre]` sin `v` ni metadatos. Si alguna no se reconoce añade `Version comparison unavailable.\n`; si difieren, `Restart pending: server and installed CLI versions differ. Restart the intended server manually using its existing supervisor; \`odin restart\` manages only the pidfile-tracked daemon.\n`.

## Comandos

Todo error es `fatal` (`odin: <mensaje>`, código 1). El puerto es `-p`, si no `ODIN_PORT` (1–65535; lo demás se ignora), si no 7438. `-p PUERTO` y `-p=PUERTO`: `-p requires a port`, `-p requires a port between 1 and 65535, got "<x>"`. Un argumento de más: `unknown <comando> argument: <x>`. Plazos (sustituibles con `Cli.daemon`): disponibilidad 15 s, bloqueo 20 s, `SIGTERM` 10 s, `SIGKILL` 5 s, sondeo 100 ms.

**Puerto ocupado** (`assertPortFree`): si la sonda no da `not_running`, error `<unmanaged Odin listener|unknown listener> on port <p> (owning PID unavailable); not managed by this pidfile; not signaling or adopting it; verify the owner locally and stop it manually if appropriate`. Es «Odin» solo si el servicio se identificó.

### `odin run [-d|--detach] [-p PUERTO]`

Sin `-d`: `serveWith` en primer plano, también con `ODIN_SOCKET` (con `-p`: `socket transport cannot be combined with an explicit TCP port`). Con `-d` (`ODIN_SOCKET` definido: `run -d manages a TCP daemon; unset ODIN_SOCKET`):

1. Crea el directorio de datos (`0700`) y toma el bloqueo, que cubre hasta el final.
2. Admisión. Si `serve.pid` existe y el proceso vive: sin token → error de registro heredado, que se conserva; token confirmado → `already running (pid <n>) on port <p>; use \`odin stop\` before starting again`; sonda `unreachable` → error que conserva el registro; si no → `Clearing unmanaged pidfile (pid <n> not confirmed as the daemon on port <p>)` y se borra. Si el proceso no vive, se borra. Después, el puerto debe estar libre.
3. Genera un token (16 bytes, hexadecimal) y lanza `node bin/odin.js serve <puerto>` separado, con la salida en `serve.log` y las variables internas `ODIN_RUN_READY_FILE` y `ODIN_RUN_READY_TOKEN`.
4. Espera el aviso con **su** token: `Started odin daemon: pid <n> on port <p>`. Si el hijo termina o vence el plazo, lo detiene, retira el aviso y el registro si son suyos y falla con `daemon did not start; recent log lines from <ruta>:` y las últimas 15 líneas.

Lado hijo, `daemonChild(env, dataDir)`: con ambas variables devuelve `{ token, onReady }` y las **borra del entorno**, para que no las herede otro servidor. `onReady` escribe `serve.pid` y después el aviso, con el puerto ya enlazado.

### `odin ps`

`running (pid <n>) on port <p>` y las líneas de `daemonVersionStatus` (código 0). En los demás casos termina con 1:

- Sin registro, o con el proceso muerto (borra el registro): puerto ocupado → su error; si no, `not running` y `daemon is not running`.
- Registro sin token: `unmanaged legacy record (pid <n>) on port <p>; daemon identity unavailable` y error.
- Identidad sin confirmar: `unreachable (pid <n>) on port <p>` y `daemon is not answering on port <p>: <observación>`.

### `odin stop`

Bajo el bloqueo: sin registro → comprueba el puerto y falla con `no daemon pidfile; nothing to stop`; proceso muerto → `Removed stale pidfile (pid <n> was not running)` (código 0); identidad sin confirmar → error que no señala y conserva el registro. Si se confirma: `SIGTERM`, espera, `SIGKILL`, espera; borra el registro si no cambió y escribe `Stopped odin daemon (pid <n>)`. Si ni así termina, conserva el registro y falla.

### `odin logs [-f|--follow]`

Copia `serve.log` a la salida; con `-f` sigue lo que se añada hasta Ctrl+C. Sin archivo: `no daemon log yet at <ruta>`.

### `odin restart [-p PUERTO]`

Valida todo antes de detener nada (`ODIN_SOCKET`: `restart manages a TCP daemon; unset ODIN_SOCKET`). Puerto: `-p`, si no el del registro, si no el habitual. Si el proceso del registro vive, lo detiene (error → `stop daemon for restart: <causa>`; si solo falta confirmar la identidad y el registro tiene token: `Pid <n> is alive but not confirmed as the daemon; not stopping it` y sigue, dejando la decisión a la admisión). Después, como `run -d`.

## Pruebas

`test/unit/cli/daemon.test.js` (procesos reales con directorio de datos temporal): ciclo completo, doble arranque, proceso ajeno con el mismo identificador, registro dañado y heredado, puerto ocupado, arranque fallido y bloqueo. `test/unit/server/serve.test.js` cubre el puerto ya ocupado por la misma instancia y `test/unit/cloud/cli.test.js` las líneas de versión.

```bash
node --test test/unit/cli/daemon.test.js test/unit/server/serve.test.js test/unit/cloud/cli.test.js
```
