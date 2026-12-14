#!/usr/bin/env bash
# Ejecuta Playwright con Node y Playwright nativos de macOS.
# Uso: bash scripts/test-mac.sh [show-report|install-ffmpeg] [args de Playwright]

set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

PLAYWRIGHT_CLI="node_modules/@playwright/test/cli.js"

case "${1:-}" in
	install-browsers)
		exec node "$PLAYWRIGHT_CLI" install chromium firefox webkit
		;;
	show-report)
		shift
		exec node "$PLAYWRIGHT_CLI" show-report "$@"
		;;
	install-ffmpeg)
		exec node "$PLAYWRIGHT_CLI" install ffmpeg
		;;
esac

exec node "$PLAYWRIGHT_CLI" test "$@"
