#!/usr/bin/env bash
# Instala el kit SDD de pruebas (Jest + Playwright) en un repo template.
#
# Uso: kit/instalar.sh <angular|express|nest> <ruta-repo> [--dry-run] [--force]
#   --dry-run  Muestra lo que haría, sin modificar nada.
#   --force    Sobrescribe los archivos del kit que ya existan en el repo.
#
# Se puede ejecutar varias veces: reinstala el preset y reemplaza los bloques kit-pruebas.

set -euo pipefail

KIT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ_KIT="$(cd "$KIT_DIR/.." && pwd)"
LIB="$KIT_DIR/lib/kit.mjs"
SKILL_PLAYWRIGHT="$RAIZ_KIT/.agents/skills/playwright-cli"

DRY=false
FORCE=false
STACK=""
DESTINO=""
AVISOS=0

uso() {
  sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'
  exit "${1:-0}"
}

for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY=true ;;
    --force) FORCE=true ;;
    -h | --help) uso 0 ;;
    -*) echo "Opción desconocida: $arg" >&2; uso 1 ;;
    *)
      if [ -z "$STACK" ]; then STACK="$arg"
      elif [ -z "$DESTINO" ]; then DESTINO="$arg"
      else echo "Argumento de más: $arg" >&2; uso 1
      fi
      ;;
  esac
done

paso() { printf '\n== %s\n' "$*"; }
info() { printf '   %s\n' "$*"; }
aviso() { printf '   AVISO: %s\n' "$*"; AVISOS=$((AVISOS + 1)); }
falla() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

# hacer "<descripción>" comando args...  → ejecuta, o solo describe con --dry-run
hacer() {
  local descripcion="$1"
  shift
  if $DRY; then
    info "[dry-run] $descripcion"
  else
    info "→ $descripcion"
    "$@"
  fi
}

# en_destino comando args...  → ejecuta el comando dentro del repo destino
en_destino() { (cd "$DESTINO" && "$@"); }

# node_kit comando args...  → utilidades de kit/lib/kit.mjs (con --dry-run si corresponde)
node_kit() {
  if $DRY; then node "$LIB" "$@" --dry-run; else node "$LIB" "$@"; fi
}

# copiar <origen> <ruta relativa en el destino>  → no pisa archivos distintos salvo con --force
copiar() {
  local origen="$1" rel="$2"
  local destino="$DESTINO/$rel"
  if [ -e "$destino" ]; then
    if cmp -s "$origen" "$destino"; then
      info "= $rel (igual)"
      return 0
    fi
    if ! $FORCE; then
      aviso "$rel ya existe y es distinto: no se toca (usa --force para sobrescribir)"
      return 0
    fi
  fi
  if $DRY; then
    if [ -e "$destino" ]; then info "[dry-run] sobrescribir $rel"; else info "[dry-run] crear $rel"; fi
  else
    mkdir -p "$(dirname "$destino")"
    cp "$origen" "$destino"
    info "→ $rel"
  fi
}

# copiar_carpeta <carpeta origen> <prefijo relativo en el destino>
copiar_carpeta() {
  local origen="$1" prefijo="$2" rel
  while IFS= read -r rel; do
    copiar "$origen/$rel" "$prefijo$rel"
  done < <(cd "$origen" && find . -type f ! -name '.DS_Store' | sed 's|^\./||' | sort)
}

# ------------------------------------------------------------------ argumentos

[ -n "$STACK" ] && [ -n "$DESTINO" ] || uso 1
case "$STACK" in
  angular | express | nest) ;;
  *) falla "Stack inválido: $STACK (usa angular, express o nest)" ;;
esac
STACK_DIR="$KIT_DIR/$STACK"
PRESET_ID="sdd-$STACK"
[ -d "$DESTINO" ] || falla "No existe la carpeta $DESTINO"
DESTINO="$(cd "$DESTINO" && pwd)"
[ "$DESTINO" != "$RAIZ_KIT" ] || falla "El destino es el propio repo del kit"

$DRY && printf 'Modo --dry-run: no se modifica nada.\n'

# ------------------------------------------------------------------ 1. validaciones

paso "1. Validaciones"
for cmd in git node npm npx specify; do
  command -v "$cmd" >/dev/null 2>&1 || falla "Falta el comando $cmd"
done
git -C "$DESTINO" rev-parse --git-dir >/dev/null 2>&1 || falla "$DESTINO no es un repo git"
[ -f "$DESTINO/package.json" ] || falla "$DESTINO no tiene package.json"
DETECTADO="$(node "$LIB" detectar-stack "$DESTINO")"
[ "$DETECTADO" = "$STACK" ] || falla "El repo parece '$DETECTADO', no '$STACK'"
info "Stack: $STACK · Preset: $PRESET_ID · Repo: $DESTINO"

NODE_MAYOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAYOR" -ge 24 ] || aviso "Node $NODE_MAYOR en esta máquina: el kit apunta a Node 24"
if [ "$STACK" = express ] && [ "$(node "$LIB" tipo-modulo "$DESTINO")" != module ]; then
  aviso 'package.json no tiene "type": "module"; el kit de Express es ESM (jest.config.js, playwright.config.js y tests usan import/export)'
fi
[ -z "$(git -C "$DESTINO" status --porcelain)" ] || aviso "El repo tiene cambios sin commitear"
[ ! -d "$DESTINO/e2e" ] || aviso "Existe e2e/: el kit usa tests/ para Playwright (revisa si hay que migrar esos tests)"
[ ! -f "$DESTINO/cypress.config.ts" ] && [ ! -f "$DESTINO/cypress.config.js" ] || aviso "Hay configuración de Cypress: el kit usa Playwright"

# ------------------------------------------------------------------ 2. spec kit

paso "2. Spec Kit"
if [ -d "$DESTINO/.specify" ]; then
  info "Spec Kit ya está inicializado"
  grep -q '"copilot"' "$DESTINO/.specify/integration.json" 2>/dev/null || aviso "La integración de Spec Kit no es copilot"
else
  hacer "specify init --here --integration copilot --script sh" \
    en_destino specify init --here --integration copilot --script sh --force --non-interactive
fi
if [ -d "$DESTINO/.specify/extensions/bug" ]; then
  info "Extensión bug: instalada"
else
  hacer "specify extension add bug" en_destino specify extension add bug
fi

# ------------------------------------------------------------------ 3. preset

paso "3. Preset $PRESET_ID"
for otro in "$DESTINO"/.specify/presets/*/; do
  [ -d "$otro" ] || continue
  id="$(basename "$otro")"
  [ "$id" = "$PRESET_ID" ] || aviso "Hay otro preset instalado: $id (revisa el orden con: specify preset list)"
done
if [ -d "$DESTINO/.specify/presets/$PRESET_ID" ]; then
  hacer "specify preset remove $PRESET_ID (reinstalación)" en_destino specify preset remove "$PRESET_ID"
fi
hacer "specify preset add --dev $STACK_DIR/preset" en_destino specify preset add --dev "$STACK_DIR/preset"

# ------------------------------------------------------------------ 4. constitution

paso "4. Constitution"
CONSTITUCION="$DESTINO/.specify/memory/constitution.md"
if [ -f "$CONSTITUCION" ] && grep -q '\[PROJECT_NAME\]' "$CONSTITUCION"; then
  aviso "La constitution sigue siendo la plantilla sin rellenar; complétala con /speckit-constitution"
fi
node_kit constitucion "$CONSTITUCION" "$STACK_DIR/constitucion-pruebas.md"

# ------------------------------------------------------------------ 5. archivos

paso "5. Archivos del kit"
copiar_carpeta "$STACK_DIR/proyecto" ""
node_kit bloque "$DESTINO/.github/copilot-instructions.md" "$STACK_DIR/copilot-instructions-pruebas.md"
if [ -d "$SKILL_PLAYWRIGHT" ]; then
  copiar_carpeta "$SKILL_PLAYWRIGHT" ".github/skills/playwright-cli/"
else
  aviso "No se encontró la skill playwright-cli en $SKILL_PLAYWRIGHT"
fi

GITIGNORE="$DESTINO/.gitignore"
ENCABEZADO_GITIGNORE=false
for linea in 'tests/.env' 'test-results/' 'playwright-report/' 'blob-report/' 'playwright/.cache/' 'playwright/.auth/' '.playwright-cli/'; do
  if [ -f "$GITIGNORE" ] && grep -qxF -e "$linea" -e "/$linea" "$GITIGNORE"; then continue; fi
  if $DRY; then
    info "[dry-run] .gitignore: + $linea"
    continue
  fi
  if ! $ENCABEZADO_GITIGNORE; then
    printf '\n# Kit SDD de pruebas (Playwright)\n' >>"$GITIGNORE"
    ENCABEZADO_GITIGNORE=true
  fi
  printf '%s\n' "$linea" >>"$GITIGNORE"
  info "→ .gitignore: + $linea"
done

# ------------------------------------------------------------------ 6. package.json

paso "6. package.json y dependencias"
node_kit scripts "$DESTINO" "$STACK_DIR/scripts.json"
QUITAR="$(node "$LIB" deps "$DESTINO" "$STACK_DIR/dependencias.txt" quitar)"
AGREGAR="$(node "$LIB" deps "$DESTINO" "$STACK_DIR/dependencias.txt" agregar)"
if [ -n "$QUITAR" ]; then
  # shellcheck disable=SC2086
  hacer "npm rm $QUITAR" en_destino npm rm $QUITAR
fi
if [ -n "$AGREGAR" ]; then
  # shellcheck disable=SC2086
  hacer "npm i -D $AGREGAR" en_destino npm i -D $AGREGAR
fi
if [ "$STACK" = angular ]; then
  hacer "npx playwright install chromium" en_destino npx playwright install chromium
fi

# ------------------------------------------------------------------ 7. ajustes del stack

paso "7. Ajustes de $STACK"
case "$STACK" in
  angular)
    node_kit tsconfig-spec-jest "$DESTINO"
    node_kit angular-sin-karma "$DESTINO"
    [ ! -f "$DESTINO/karma.conf.js" ] || aviso "Existe karma.conf.js: Jest no lo usa (bórralo si nadie más lo necesita)"
    ;;
  nest)
    node_kit nest-build-excluir "$DESTINO"
    [ ! -f "$DESTINO/test/jest-e2e.json" ] || aviso "test/jest-e2e.json quedó obsoleto: los E2E son Playwright en tests/ (bórralo junto con test/ si no se usa)"
    ;;
  express)
    info "Sin ajustes adicionales"
    ;;
esac

# ------------------------------------------------------------------ resumen

paso "Resumen"
$DRY && info "Modo --dry-run: no se modificó nada."
info "Avisos: $AVISOS"
cat <<EOF

Siguientes pasos en $DESTINO:
  1. cp tests/.env.example tests/.env   y completar los valores (no se versiona)
  2. npm test
  3. npm run test:e2e
  4. specify preset resolve tasks-template   (debe resolver al preset $PRESET_ID)
EOF
