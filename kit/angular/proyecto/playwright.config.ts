import { existsSync } from 'node:fs';
import * as path from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import type { OpcionesApiMock } from './tests/fixtures/api-mock';

// Kit SDD · Angular. Los tests Playwright viven siempre en tests/.
// Variables locales de prueba (no versionadas). Plantilla: tests/.env.example
const archivoEnv = path.join(__dirname, 'tests', '.env');
if (existsSync(archivoEnv)) process.loadEnvFile(archivoEnv);

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4200';
const API_URL = process.env.API_URL;
const esLocal = ['localhost', '127.0.0.1'].includes(new URL(BASE_URL).hostname);

export default defineConfig<OpcionesApiMock>({
  testDir: './tests',
  testMatch: '**/*.ui.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      // Siempre: el backend se reemplaza por los mocks de tests/datos/<###-funcionalidad>/mocks/.
      name: 'ui-mock',
      use: { ...devices['Desktop Chrome'], modoApi: 'mock' },
    },
    {
      // Solo si API_URL está definida: los mismos tests contra el API real.
      // La app debe estar configurada para llamar a ese API (environment o proxy de ng serve).
      name: 'ui-integracion',
      use: { ...devices['Desktop Chrome'], modoApi: 'real' },
      testIgnore: API_URL ? undefined : '**/*',
    },
  ],
  // Si BASE_URL es local, Playwright levanta la app (o reutiliza la que ya esté corriendo).
  webServer: esLocal
    ? {
        command: 'npm run start',
        url: BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      }
    : undefined,
});
