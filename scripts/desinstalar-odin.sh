#!/usr/bin/env bash
# Desinstala odin-memory por completo para poder hacer una instalación limpia.
#
# Por defecto es un SIMULACRO: muestra lo que haría sin tocar nada. Con --yes lo hace.
#
# Uso:
#   scripts/desinstalar-odin.sh [--yes] [--keep-data] [--no-backup] [--workspace DIR]...
#
#   --yes            Ejecuta los cambios (sin esto, solo informa).
#   --keep-data      No borra el directorio de datos (~/.odin-memory u ODIN_DATA_DIR).
#   --no-backup      Borra los datos sin copia previa (por defecto se guarda un .tar.gz en $HOME).
#   --workspace DIR  Quita también la instalación por espacio de trabajo de DIR
#                    (.vscode/mcp.json, .github/instructions, .github/hooks). Repetible.
#
# Qué quita:
#   1. El registro en Copilot: VS Code (estable e Insiders) y Copilot CLI: servidor MCP
#      «odin-memory», instrucciones, bloque de protocolo y hooks.
#   2. Los procesos de odin: el demonio de `odin run -d` (serve.pid) y cualquier
#      `odin serve|mcp|run|tui` en marcha.
#   3. El paquete global de npm (`npm install -g` o `npm link`) y enlaces `odin` sueltos.
#   4. El directorio de datos (memorias, cloud.json, serve.log…), con copia previa.
# Qué NO toca (solo lo avisa): carpetas .odin-memory de los proyectos (config.json y
# chunks de Git Sync, que viven en cada repositorio), variables ODIN_* en los archivos
# de arranque del shell y servicios de launchd/systemd escritos a mano.
#
# Requiere bash y, para editar los JSON de configuración, Node.js.

set -euo pipefail

APPLY=0
KEEP_DATA=0
BACKUP=1
WORKSPACES=()

while [ $# -gt 0 ]; do
  case "$1" in
    --yes) APPLY=1 ;;
    --keep-data) KEEP_DATA=1 ;;
    --no-backup) BACKUP=0 ;;
    --workspace)
      [ $# -ge 2 ] || { echo "error: --workspace requiere un directorio" >&2; exit 2; }
      WORKSPACES+=("$2"); shift ;;
    -h|--help) sed -n '2,26p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "error: opción desconocida: $1 (usa --help)" >&2; exit 2 ;;
  esac
  shift
done

SERVER_NAME="odin-memory"
DATA_DIR="${ODIN_DATA_DIR:-$HOME/.odin-memory}"
COPILOT_DIR="${COPILOT_HOME:-$HOME/.copilot}"
STAMP="$(date +%Y%m%d-%H%M%S)"
CHANGES=0
NOTES=()

if [ "$(uname -s)" = "Darwin" ]; then
  VSCODE_DIRS=("$HOME/Library/Application Support/Code/User" "$HOME/Library/Application Support/Code - Insiders/User")
else
  CONFIG_HOME="${XDG_CONFIG_HOME:-$HOME/.config}"
  VSCODE_DIRS=("$CONFIG_HOME/Code/User" "$CONFIG_HOME/Code - Insiders/User")
fi

say()  { printf '%s\n' "$*"; }
act()  { CHANGES=$((CHANGES + 1)); if [ "$APPLY" = 1 ]; then say "  ✔ $*"; else say "  → $*"; fi; }
note() { NOTES+=("$*"); }
have() { command -v "$1" >/dev/null 2>&1; }

# Ejecuta un comando solo con --yes.
run() { if [ "$APPLY" = 1 ]; then "$@"; fi; }

# Borra un archivo si existe.
remove_file() {
  local path="$1"
  [ -e "$path" ] || [ -L "$path" ] || return 0
  act "borrar $path"
  run rm -f "$path"
}

# Quita una clave de servidor MCP de un JSON (admite comentarios y comas finales).
# Hace copia .bak-<fecha> antes de escribir. Uso: remove_mcp_server <archivo> <servers|mcpServers>
remove_mcp_server() {
  local path="$1" key="$2"
  [ -f "$path" ] || return 0
  if ! have node; then
    grep -q "\"$SERVER_NAME\"" "$path" && note "Sin Node.js: quita a mano «${SERVER_NAME}» de $path"
    return 0
  fi
  local found
  found="$(node - "$path" "$key" "$SERVER_NAME" check <<'NODE'
const fs = require('fs');
const [path, key, name, mode] = process.argv.slice(2);
const raw = fs.readFileSync(path, 'utf8');
// Quita comentarios // y /* */ fuera de cadenas y comas finales (JSONC de VS Code).
let out = '', i = 0, str = false;
while (i < raw.length) {
  const c = raw[i], n = raw[i + 1];
  if (str) { out += c; if (c === '\\') { out += n ?? ''; i += 2; continue; } if (c === '"') str = false; i++; continue; }
  if (c === '"') { str = true; out += c; i++; continue; }
  if (c === '/' && n === '/') { while (i < raw.length && raw[i] !== '\n') i++; continue; }
  if (c === '/' && n === '*') { i += 2; while (i < raw.length && !(raw[i] === '*' && raw[i + 1] === '/')) i++; i += 2; continue; }
  out += c; i++;
}
let doc;
try { doc = JSON.parse(out.replace(/,(\s*[}\]])/g, '$1')); } catch { console.log('unparseable'); process.exit(0); }
const servers = doc && typeof doc === 'object' ? doc[key] : undefined;
if (!servers || typeof servers !== 'object' || !Object.hasOwn(servers, name)) { console.log('absent'); process.exit(0); }
if (mode === 'apply') {
  delete servers[name];
  fs.writeFileSync(path, `${JSON.stringify(doc, null, 2)}\n`);
}
console.log('present');
NODE
)"
  case "$found" in
    present)
      act "quitar el servidor MCP «${SERVER_NAME}» de $path (copia en $path.bak-$STAMP)"
      if [ "$APPLY" = 1 ]; then
        cp "$path" "$path.bak-$STAMP"
        node - "$path" "$key" "$SERVER_NAME" apply >/dev/null <<'NODE'
const fs = require('fs');
const [path, key, name] = process.argv.slice(2);
const raw = fs.readFileSync(path, 'utf8');
let out = '', i = 0, str = false;
while (i < raw.length) {
  const c = raw[i], n = raw[i + 1];
  if (str) { out += c; if (c === '\\') { out += n ?? ''; i += 2; continue; } if (c === '"') str = false; i++; continue; }
  if (c === '"') { str = true; out += c; i++; continue; }
  if (c === '/' && n === '/') { while (i < raw.length && raw[i] !== '\n') i++; continue; }
  if (c === '/' && n === '*') { i += 2; while (i < raw.length && !(raw[i] === '*' && raw[i + 1] === '/')) i++; i += 2; continue; }
  out += c; i++;
}
const doc = JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
delete doc[key][name];
fs.writeFileSync(path, `${JSON.stringify(doc, null, 2)}\n`);
NODE
      fi ;;
    unparseable) note "No se pudo leer $path como JSON: quita a mano la entrada «${SERVER_NAME}»" ;;
  esac
}

# Quita el bloque de protocolo de odin de un archivo de instrucciones; si queda vacío, lo borra.
remove_protocol_block() {
  local path="$1"
  [ -f "$path" ] || return 0
  grep -q '<!-- BEGIN ODIN MEMORY PROTOCOL -->' "$path" || return 0
  act "quitar el bloque de protocolo de odin de $path (copia en $path.bak-$STAMP)"
  if [ "$APPLY" = 1 ]; then
    cp "$path" "$path.bak-$STAMP"
    local tmp="$path.tmp-$STAMP"
    awk '/<!-- BEGIN ODIN MEMORY PROTOCOL -->/{skip=1} !skip{print} /<!-- END ODIN MEMORY PROTOCOL -->/{skip=0}' "$path" > "$tmp"
    if [ -z "$(tr -d '[:space:]' < "$tmp")" ]; then rm -f "$tmp" "$path"; else mv "$tmp" "$path"; fi
  fi
}

if [ "$APPLY" = 1 ]; then
  say "Desinstalando odin-memory…"
else
  say "SIMULACRO: nada se modifica. Repite con --yes para aplicar."
fi
say ""

# ─── 1. Registro en Copilot ──────────────────────────────────────────────────
# Primero el registro: así VS Code no vuelve a lanzar el servidor MCP al matarlo.
say "1. Registro en Copilot (VS Code y Copilot CLI)"
for dir in "${VSCODE_DIRS[@]}"; do
  remove_mcp_server "$dir/mcp.json" servers
  remove_file "$dir/prompts/odin-memory.instructions.md"
done
remove_mcp_server "$COPILOT_DIR/mcp-config.json" mcpServers
remove_protocol_block "$COPILOT_DIR/copilot-instructions.md"
remove_file "$COPILOT_DIR/hooks/odin-memory.json"
for ws in ${WORKSPACES[@]+"${WORKSPACES[@]}"}; do
  if [ ! -d "$ws" ]; then note "El espacio de trabajo $ws no existe"; continue; fi
  remove_mcp_server "$ws/.vscode/mcp.json" servers
  remove_file "$ws/.github/instructions/odin-memory.instructions.md"
  remove_file "$ws/.github/hooks/odin-memory.json"
  [ -d "$ws/.odin-memory" ] && note "Se conserva $ws/.odin-memory (configuración y chunks de Git Sync del proyecto)"
done
for dir in "${VSCODE_DIRS[@]}" "$COPILOT_DIR"; do
  for backup in "$dir"/*.odin-backup; do
    [ -e "$backup" ] && note "Copia que hizo odin al instalarse (contenido original): $backup"
  done
done

# ─── 2. Procesos ─────────────────────────────────────────────────────────────
say "2. Procesos de odin"
ODIN_PROCESS='(^|/)odin(\.js)? (serve|mcp|run|tui)( |$)'
PIDFILE="$DATA_DIR/serve.pid"
if [ -f "$PIDFILE" ]; then
  DAEMON_PID="$(sed -n 's/.*"pid"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*/\1/p' "$PIDFILE" | head -1)"
  # El archivo puede ser antiguo y el sistema haber dado ese PID a otro programa.
  if [ -n "$DAEMON_PID" ] && ps -o command= -p "$DAEMON_PID" 2>/dev/null | grep -Eq "$ODIN_PROCESS"; then
    act "parar el demonio de odin (pid $DAEMON_PID, de $PIDFILE)"
    if [ "$APPLY" = 1 ]; then
      kill -TERM "$DAEMON_PID" 2>/dev/null || true
      for _ in $(seq 1 50); do kill -0 "$DAEMON_PID" 2>/dev/null || break; sleep 0.2; done
      kill -0 "$DAEMON_PID" 2>/dev/null && kill -KILL "$DAEMON_PID" 2>/dev/null || true
    fi
  fi
fi
# Cualquier otro `odin serve|mcp|run|tui` (también `node …/bin/odin.js …`), salvo este script.
PIDS="$(pgrep -f "$ODIN_PROCESS" 2>/dev/null | grep -v "^$$\$" || true)"
for pid in $PIDS; do
  [ "${DAEMON_PID:-}" = "$pid" ] && continue
  cmd="$(ps -o command= -p "$pid" 2>/dev/null || true)"
  [ -n "$cmd" ] || continue
  act "terminar el proceso $pid: $cmd"
  run kill -TERM "$pid" 2>/dev/null || true
done

# ─── 3. Paquete global y enlaces ─────────────────────────────────────────────
say "3. Paquete global de npm y enlaces «odin»"
if have npm && npm ls -g --depth=0 "$SERVER_NAME" >/dev/null 2>&1; then
  act "npm uninstall -g $SERVER_NAME (también deshace un npm link)"
  run npm uninstall -g "$SERVER_NAME" >/dev/null
fi
# Enlaces `odin` que quedan en el PATH y apuntan a un bin/odin.js.
IFS=: read -r -a PATH_DIRS <<< "$PATH"
SEEN=""
for dir in "${PATH_DIRS[@]}"; do
  bin="$dir/odin"
  case ":$SEEN:" in *":$bin:"*) continue ;; esac
  SEEN="$SEEN:$bin"
  [ -e "$bin" ] || [ -L "$bin" ] || continue
  target="$(readlink "$bin" 2>/dev/null || true)"
  if [ -L "$bin" ] && [[ "$target" == *bin/odin.js ]]; then
    if [ "$APPLY" = 1 ] && [ ! -L "$bin" ]; then continue; fi # ya lo quitó npm
    act "borrar el enlace $bin → $target"
    run rm -f "$bin"
  else
    note "Hay un «odin» en $bin que no es un enlace a bin/odin.js: revísalo a mano"
  fi
done

# ─── 4. Datos ────────────────────────────────────────────────────────────────
say "4. Directorio de datos ($DATA_DIR)"
case "$DATA_DIR" in
  ""|"/"|"$HOME"|"$HOME/") say "  ✖ ODIN_DATA_DIR apunta a una ruta peligrosa ($DATA_DIR): no se borra"; KEEP_DATA=1 ;;
esac
if [ -d "$DATA_DIR" ]; then
  if [ "$KEEP_DATA" = 1 ]; then
    note "Se conservan los datos en $DATA_DIR (--keep-data)"
  else
    if [ "$BACKUP" = 1 ]; then
      ARCHIVE="$HOME/odin-memory-backup-$STAMP.tar.gz"
      act "copiar $DATA_DIR en $ARCHIVE"
      run tar -czf "$ARCHIVE" -C "$(dirname "$DATA_DIR")" "$(basename "$DATA_DIR")"
    fi
    act "borrar $DATA_DIR (memorias, cloud.json, serve.pid/log/lock)"
    run rm -rf "$DATA_DIR"
  fi
fi

# ─── Avisos ──────────────────────────────────────────────────────────────────
for rc in "$HOME/.zshrc" "$HOME/.zprofile" "$HOME/.bashrc" "$HOME/.bash_profile" "$HOME/.profile" "$HOME/.config/fish/config.fish"; do
  [ -f "$rc" ] && grep -q 'ODIN_' "$rc" && note "Variables ODIN_* en $rc: quítalas si no las quieres en la instalación nueva"
done
for unit in "$HOME"/Library/LaunchAgents/*odin* "$HOME"/.config/systemd/user/*odin*; do
  [ -e "$unit" ] && note "Servicio que arranca odin: $unit (desactívalo y bórralo a mano)"
done
if env | grep -q '^ODIN_'; then
  note "Este shell tiene variables ODIN_* definidas: $(env | grep '^ODIN_' | cut -d= -f1 | tr '\n' ' ')"
fi

say ""
if [ "${#NOTES[@]}" -gt 0 ]; then
  say "Revisa a mano:"
  for n in "${NOTES[@]}"; do say "  • $n"; done
  say ""
fi
if [ "$CHANGES" = 0 ]; then
  say "No se encontró ninguna instalación de odin que quitar."
elif [ "$APPLY" = 1 ]; then
  say "Listo: $CHANGES cambio(s). Reinicia VS Code y las sesiones de Copilot CLI abiertas."
else
  say "$CHANGES cambio(s) pendientes. Repite con --yes para aplicarlos."
fi
cat <<'EOF'

Instalación limpia (desde el repositorio odin-memory, con Node 24):
  npm ci
  npm install -g .            # o: npm link
  odin version
  odin setup vscode-copilot   # y/o: odin setup copilot-cli
EOF
