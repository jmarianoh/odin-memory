@echo off
setlocal

rem Ejecuta Playwright con Node y Playwright nativos de Windows.
rem Uso: scripts\test-win.cmd [show-report^|install-ffmpeg] [args de Playwright]

cd /d "%~dp0.."

set "PLAYWRIGHT_CLI=node_modules\@playwright\test\cli.js"

if "%~1"=="install-browsers" (
	node "%PLAYWRIGHT_CLI%" install firefox webkit ffmpeg
	exit /b
)

if "%~1"=="show-report" (
	shift
	node "%PLAYWRIGHT_CLI%" show-report %*
	exit /b %errorlevel%
)

if "%~1"=="install-ffmpeg" (
	node "%PLAYWRIGHT_CLI%" install ffmpeg
	exit /b %errorlevel%
)

node "%PLAYWRIGHT_CLI%" test %*
exit /b %errorlevel%
