import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test as base, expect } from '@playwright/test';
import * as fabricas from '../datos/fabricas/index.js';

// Kit SDD · fixtures de datos de prueba.
// - datos: referencias a registros PRECARGADOS (solo lectura) de tests/datos/<carpeta>/datos.json,
//   mezcladas con datos.<TEST_ENV>.json si existe (p. ej. datos.qa.json).
// - fabricas: generadores de datos únicos con prefijo e2e- (tests/datos/fabricas/).
// <carpeta> es la primera carpeta del test dentro de tests/: tests/001-pagos/x.api.spec.js → 001-pagos.

/**
 * Lee una variable de tests/.env (o del entorno). Falla con un mensaje claro si no existe.
 * @param {string} nombre
 * @returns {string}
 */
export function variableDeEntorno(nombre) {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(`Falta la variable ${nombre}. Defínela en tests/.env (plantilla: tests/.env.example).`);
  }
  return valor;
}

/**
 * @param {string} archivo
 * @returns {Record<string, any>}
 */
function leerJson(archivo) {
  return existsSync(archivo) ? JSON.parse(readFileSync(archivo, 'utf8')) : {};
}

// Fixtures: carpetaDatos (string), datos (objeto de datos.json) y fabricas (módulo de fábricas).
export const test = base.extend({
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
