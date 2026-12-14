#!/usr/bin/env node

const { spawnSync } = require('node:child_process');
const path = require('node:path');

const projectDir = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
// Mantener el comportamiento de escritorio original para las ejecuciones sin perfil.
if (!['show-report', 'install-ffmpeg', 'install-browsers'].includes(args[0]) &&
    !args.some(a => a === '--project' || a.startsWith('--project='))) {
  args.unshift('--project=ui-mock', '--project=ui-integracion');
}
let command;
let commandArgs;
let shell = false;

if (process.platform === 'darwin') {
  command = '/bin/bash';
  commandArgs = [path.join(projectDir, 'scripts', 'test-mac.sh'), ...args];
} else if (process.platform === 'win32') {
  command = process.env.ComSpec || 'cmd.exe';
  commandArgs = ['/d', '/c', path.join(projectDir, 'scripts', 'test-win.cmd'), ...args];
  shell = true;
} else {
  // WSL conserva el flujo de Node de Windows; Linux nativa usa el flujo local.
  const fs = require('node:fs');
  const isWsl = fs.existsSync('/proc/version')
    && /microsoft/i.test(fs.readFileSync('/proc/version', 'utf8'));

  command = '/bin/bash';
  commandArgs = [path.join(
    projectDir,
    'scripts',
    isWsl ? 'test-win.sh' : 'test-mac.sh',
  ), ...args];
}

const result = spawnSync(command, commandArgs, {
  cwd: projectDir,
  stdio: 'inherit',
  shell,
  env: process.env,
});

if (result.error) {
  console.error(`No se pudo ejecutar el script de Playwright: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
