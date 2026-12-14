import { existsSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import { test as base, expect } from './datos';

// Fixture apiMock para el proyecto ui-mock.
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
  demoraMs?: number;
  abortar?: boolean;
};

type FixturesApiMock = {
  verificarNoImpacto: void;
  apiMock: { usar: (...nombres: string[]) => Promise<void> };
};

export const test = base.extend<OpcionesApiMock & FixturesApiMock>({
  modoApi: ['mock', { option: true }],
  verificarNoImpacto: [async ({ page, modoApi, baseURL }, use, info) => {
    if (modoApi !== 'real' || !info.tags.includes('@no-impacto')) return use();
    const operaciones = info.annotations.filter(a => a.type === 'operacion').map(a => a.description);
    if (!operaciones.length) throw new Error('Faltan operaciones para verificar no impacto');
    const api = new URL(process.env.API_URL!);
    const origenes = new Set([api.origin, new URL(baseURL!).origin]); // El frontend puede usar proxy.
    const pendientes = new Set(operaciones);
    page.on('response', respuesta => {
      const url = new URL(respuesta.url());
      const peticion = respuesta.request();
      if (origenes.has(url.origin) && respuesta.ok() && ['fetch', 'xhr'].includes(peticion.resourceType()))
        pendientes.delete(peticion.method() + ' ' + url.pathname);
    });
    await use();
    if (pendientes.size) throw new Error('No se observaron todas las operaciones exitosas de no impacto');
  }, { auto: true }],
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
            if (mock.demoraMs) await new Promise(resolve => setTimeout(resolve, mock.demoraMs));
            if (mock.abortar) return route.abort('connectionreset');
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
