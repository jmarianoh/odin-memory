import { existsSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import { test as base, expect } from '@playwright/test';
import * as fabricas from '../datos/fabricas/index';

// Kit SDD · fixtures de datos de prueba.
// - datos: referencias a registros PRECARGADOS (solo lectura) de tests/datos/<carpeta>/datos.json,
//   mezcladas con datos.<TEST_ENV>.json si existe (p. ej. datos.qa.json).
// - fabricas: generadores de datos únicos con prefijo e2e- (tests/datos/fabricas/).
// <carpeta> es la primera carpeta del test dentro de tests/: tests/001-pagos/x.api.spec.ts → 001-pagos.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Datos = Record<string, any>;

export type FixturesDatos = {
  carpetaDatos: string;
  datos: Datos;
  fabricas: typeof fabricas;
};

/** Lee una variable de tests/.env (o del entorno). Falla con un mensaje claro si no existe. */
export function variableDeEntorno(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(`Falta la variable ${nombre}. Defínela en tests/.env (plantilla: tests/.env.example).`);
  }
  return valor;
}

function leerJson(archivo: string): Datos {
  return existsSync(archivo) ? JSON.parse(readFileSync(archivo, 'utf8')) : {};
}

export const test = base.extend<FixturesDatos>({
  carpetaDatos: async ({}, use, testInfo) => {
    const relativa = path.relative(testInfo.project.testDir, testInfo.file);
    await use(relativa.split(path.sep)[0]);
  },
  datos: async ({ carpetaDatos }, use, testInfo) => {
    const carpeta = path.join(testInfo.project.testDir, 'datos', carpetaDatos);
    const ambiente = process.env.TEST_ENV;
    await use({
      ...leerJson(path.join(carpeta, 'datos.json')),
      ...(ambiente ? leerJson(path.join(carpeta, `datos.${ambiente}.json`)) : {}),
    });
  },
  fabricas: async ({}, use) => {
    await use(fabricas);
  },
});

export { expect };
