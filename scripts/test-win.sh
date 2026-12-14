#!/usr/bin/env bash
# Ejecuta Playwright con el Node de Windows (navegador nativo de la AVD) desde WSL.
# Uso: bash scripts/test-win.sh [show-report|install-ffmpeg] [args de Playwright]
# Variables opcionales: WIN_NODE (ruta WSL a node.exe), BROWSER_PATH (ruta Windows al navegador).
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -z "${WIN_NODE:-}" ]]; then
	if ! command -v cmd.exe >/dev/null 2>&1 || ! command -v wslpath >/dev/null 2>&1; then
		echo "Este flujo requiere WSL y Node de Windows. Configure WIN_NODE con la ruta WSL a node.exe." >&2
		exit 1
	fi

	LOCALAPPDATA_WIN="$(cd /mnt/c && cmd.exe /c 'echo %LOCALAPPDATA%' 2>/dev/null | tr -d '\r')"
	WIN_NODE="$(wslpath -u "$LOCALAPPDATA_WIN")/nodejs/node.exe"
fi

if [[ ! -x "$WIN_NODE" ]]; then
	echo "No se encontró node.exe en: $WIN_NODE" >&2
	echo "Active Node 24 en Windows o establezca WIN_NODE." >&2
	exit 1
fi

if [[ -z "${BROWSER_PATH:-}" ]]; then
	BROWSER_PATH='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
fi

cd "$PROJECT_DIR"
# WSL solo propaga al proceso Windows las variables listadas en WSLENV.
export WSLENV="BROWSER_PATH:BASE_URL:API_URL:TEST_ENV:E2E_HEADLESS:E2E_GRABAR_QA:E2E_SIN_GRABACION:CI${WSLENV:+:$WSLENV}"

instalar_ffmpeg() {
	local salida destino url zip
	salida="$("$WIN_NODE" node_modules/@playwright/test/cli.js install --dry-run ffmpeg | tr -d '\r')"
	while IFS='|' read -r destino url; do
		destino="$(wslpath -u "$destino")"
		if [[ -f "$destino/INSTALLATION_COMPLETE" ]]; then
			echo "Ya instalado: $destino"
			continue
		fi

		zip="$(mktemp --suffix=.zip)"
		trap 'rm -f "$zip"' RETURN
		echo "Descargando desde el espejo Microsoft: $url"
		curl -fsS -m 120 -o "$zip" "$url"
		unzip -tq "$zip" >/dev/null
		mkdir -p "$destino"
		unzip -oq "$zip" -d "$destino"
		: > "$destino/INSTALLATION_COMPLETE"
		rm -f "$zip"
		trap - RETURN
		echo "Instalado en $destino"
	done < <(printf '%s\n' "$salida" | awk '/Install location:/{d=$3} /Download fallback 1:/{print d "|" $4}')
}

COMANDO=test
case "${1:-}" in
	install-browsers)
		# En Windows se usa Edge para Chromium.
		exec "$WIN_NODE" node_modules/@playwright/test/cli.js install firefox webkit ffmpeg
		;;
	show-report)
		COMANDO=show-report
		shift
		;;
	install-ffmpeg)
		instalar_ffmpeg
		exit 0
		;;
esac

exec "$WIN_NODE" node_modules/@playwright/test/cli.js "$COMANDO" "$@"
