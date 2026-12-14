import { existsSync } from 'node:fs';
import * as path from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import type { OpcionesApiMock } from './tests/fixtures/api-mock';

// Los tests Playwright viven siempre en tests/.
// Variables locales de prueba (no versionadas). Plantilla: tests/.env.example
const archivoEnv = path.join(__dirname, 'tests', '.env');
if (existsSync(archivoEnv)) process.loadEnvFile(archivoEnv);

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4200';
const API_URL = process.env.API_URL;
const executablePath = process.env.BROWSER_PATH || (process.platform === 'win32'
  ? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  : undefined);

const perfiles = [
  { sufijo: '', dispositivo: 'Desktop Chrome', nombre: 'Chromium' },
  { sufijo: '-firefox', dispositivo: 'Desktop Firefox', nombre: 'Firefox' },
  { sufijo: '-webkit', dispositivo: 'Desktop Safari', nombre: 'WebKit' },
  { sufijo: '-android', dispositivo: 'Pixel 7', nombre: 'Android emulado (Chromium)' },
  { sufijo: '-iphone', dispositivo: 'iPhone 13', nombre: 'iPhone emulado (WebKit)' },
];

const seleccion = process.argv.filter(a => a.startsWith('--project=')).map(a => a.slice(10));
if (!API_URL && seleccion.length && seleccion.every(p => p.startsWith('ui-integracion'))) {
  throw new Error('Falta API_URL en tests/.env para ejecutar la integración. Revisa también el destino de la app o proxy.');
}

export default defineConfig<OpcionesApiMock>({
  testDir: './tests',
  testMatch: '**/*.ui.spec.ts',
  timeout: 90_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }], ['./tests/reporters/ppf.ts']],
  use: {
    baseURL: BASE_URL,
    headless: !!process.env.CI || process.env.E2E_HEADLESS === 'true',
    serviceWorkers: 'block',
  },
  projects: perfiles.flatMap(({ sufijo, dispositivo, nombre }) => {
    const perfil = devices[dispositivo];
    return [false, true].map(real => {
      const grabar = process.env.E2E_SIN_GRABACION !== 'true' && (!real || process.env.E2E_GRABAR_QA === 'true');
      const excluidos = [perfil.isMobile ? /@escritorio\b/ : /@movil\b/];
      if (real) excluidos.push(/@solo-mock\b/);
      return {
        name: (real ? 'ui-integracion' : 'ui-mock') + sufijo,
        metadata: { dispositivo: nombre },
        testIgnore: real && !API_URL ? '**/*' : undefined,
        grepInvert: excluidos,
        use: {
          ...perfil,
          browserName: perfil.defaultBrowserType,
          modoApi: real ? 'real' as const : 'mock' as const,
          launchOptions: perfil.defaultBrowserType === 'chromium' && executablePath ? { executablePath } : {},
          trace: !real && grabar ? 'retain-on-failure' as const : 'off' as const,
          screenshot: grabar ? 'on' as const : 'off' as const,
          video: grabar ? 'on' as const : 'off' as const,
        },
      };
    });
  }),
});
