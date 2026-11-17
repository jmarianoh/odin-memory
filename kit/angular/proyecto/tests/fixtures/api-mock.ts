import { existsSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import { test as base, expect } from './datos';

// Kit SDD · Angular. Fixture apiMock para el proyecto ui-mock.
// Cada mock es un JSON en tests/datos/<###-funcionalidad>/mocks/<nombre>.json:
//   {
//     "metodo": "POST",            opcional; si falta, aplica a cualquier método
//     "url": "**/api/sesion",      patrón de page.route
//     "status": 200,               opcional; 200 por defecto
//     "body": { "token": "x" },    opcional; se responde como JSON
//     "headers": { "x-a": "b" }    opcional
//   }
// Las respuestas deben respetar specs/<###-funcionalidad>/contracts/.
// En el proyecto ui-integracion (modoApi 'real') apiMock.usar() no registra nada.

export type ModoApi = 'mock' | 'real';

export type OpcionesApiMock = { modoApi: ModoApi };

export type MockApi = {
  metodo?: string;
  url: string;
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
};

type FixturesApiMock = {
  apiMock: { usar: (...nombres: string[]) => Promise<void> };
};

export const test = base.extend<OpcionesApiMock & FixturesApiMock>({
  modoApi: ['mock', { option: true }],
  apiMock: async ({ page, modoApi, carpetaDatos }, use, testInfo) => {
    const carpetaMocks = path.join(testInfo.project.testDir, 'datos', carpetaDatos, 'mocks');
    await use({
      async usar(...nombres: string[]) {
        if (modoApi === 'real') return;
        for (const nombre of nombres) {
          const archivo = path.join(carpetaMocks, `${nombre}.json`);
          if (!existsSync(archivo)) throw new Error(`No existe el mock ${archivo}`);
          const mock = JSON.parse(readFileSync(archivo, 'utf8')) as MockApi;
          await page.route(mock.url, async (route) => {
            if (mock.metodo && route.request().method() !== mock.metodo.toUpperCase()) {
              await route.fallback();
              return;
            }
            await route.fulfill({
              status: mock.status ?? 200,
              headers: mock.headers,
              ...(mock.body === undefined ? {} : { json: mock.body }),
            });
          });
        }
      },
    });
  },
});

export { expect };
export { variableDeEntorno } from './datos';
