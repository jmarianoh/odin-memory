import { existsSync } from 'node:fs';
import * as path from 'node:path';
import { defineConfig } from '@playwright/test';

// Kit SDD · NestJS. Los tests Playwright viven siempre en tests/ y prueban el API con el fixture request.
// Variables locales de prueba (no versionadas). Plantilla: tests/.env.example
const archivoEnv = path.join(__dirname, 'tests', '.env');
if (existsSync(archivoEnv)) process.loadEnvFile(archivoEnv);

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';
const url = new URL(BASE_URL);
const esLocal = ['localhost', '127.0.0.1'].includes(url.hostname);

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.api.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    extraHTTPHeaders: { Accept: 'application/json' },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'api' }],
  // Si BASE_URL es local, Playwright levanta el servicio (o reutiliza el que ya esté corriendo).
  webServer: esLocal
    ? {
        command: 'npm run start',
        port: Number(url.port || 80),
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      }
    : undefined,
});
