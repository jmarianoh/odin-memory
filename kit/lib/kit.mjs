#!/usr/bin/env node
// Utilidades de kit/instalar.sh: edición segura de JSON/JSONC y de bloques con marcadores.
// Uso: node kit/lib/kit.mjs <comando> [argumentos] [--dry-run]
// Con --dry-run solo describe el cambio; no escribe nada.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [, , comando, ...resto] = process.argv;
const seco = resto.includes('--dry-run');
const args = resto.filter((a) => a !== '--dry-run');

const INICIO = '<!-- kit-pruebas:inicio -->';
const FIN = '<!-- kit-pruebas:fin -->';

const prefijo = seco ? '[dry-run] ' : '→ ';
const decir = (texto) => console.log(`   ${texto}`);
const cambio = (texto) => decir(`${prefijo}${texto}`);

/** Quita comentarios y comas finales de un JSONC (tsconfig, angular.json) respetando las cadenas. */
function sinComentarios(texto) {
  let salida = '';
  let enCadena = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    const sig = texto[i + 1];
    if (enCadena) {
      salida += c;
      if (c === '\\') {
        salida += sig ?? '';
        i++;
      } else if (c === '"') {
        enCadena = false;
      }
      continue;
    }
    if (c === '"') {
      enCadena = true;
      salida += c;
    } else if (c === '/' && sig === '/') {
      while (i < texto.length && texto[i] !== '\n') i++;
      salida += '\n';
    } else if (c === '/' && sig === '*') {
      i += 2;
      while (i < texto.length && !(texto[i] === '*' && texto[i + 1] === '/')) i++;
      i++;
    } else {
      salida += c;
    }
  }
  return salida.replace(/,(\s*[}\]])/g, '$1');
}

function leerJson(archivo) {
  const original = readFileSync(archivo, 'utf8');
  const limpio = sinComentarios(original);
  return { datos: JSON.parse(limpio), teniaComentarios: limpio.trim() !== original.trim() };
}

function escribirJson(archivo, datos, teniaComentarios = false) {
  if (seco) return;
  writeFileSync(archivo, `${JSON.stringify(datos, null, 2)}\n`);
  if (teniaComentarios) decir(`(se quitaron los comentarios de ${path.basename(archivo)} al reescribirlo)`);
}

const unicos = (lista) => [...new Set(lista)];

/** Inserta o reemplaza el bloque kit-pruebas. Si no existe, lo pone antes del encabezado indicado o al final. */
function ponerBloque(archivo, fuente, encabezadoAntes) {
  const bloque = readFileSync(fuente, 'utf8').trim();
  if (!bloque.startsWith(INICIO) || !bloque.endsWith(FIN)) {
    throw new Error(`${fuente} debe empezar con ${INICIO} y terminar con ${FIN}`);
  }
  const rel = path.basename(archivo);
  let texto = existsSync(archivo) ? readFileSync(archivo, 'utf8') : '';
  const i = texto.indexOf(INICIO);
  const f = texto.indexOf(FIN);
  let accion;
  if (i !== -1 && f > i) {
    texto = texto.slice(0, i) + bloque + texto.slice(f + FIN.length);
    accion = `bloque kit-pruebas reemplazado en ${rel}`;
  } else {
    const m = encabezadoAntes ? encabezadoAntes.exec(texto) : null;
    if (m) {
      texto = `${texto.slice(0, m.index)}${bloque}\n\n${texto.slice(m.index)}`;
      accion = `bloque kit-pruebas insertado en ${rel} antes de "${m[0].trim()}"`;
    } else {
      texto = texto.trim() ? `${texto.trimEnd()}\n\n${bloque}\n` : `${bloque}\n`;
      accion = existsSync(archivo) ? `bloque kit-pruebas agregado al final de ${rel}` : `${rel} creado con el bloque kit-pruebas`;
    }
  }
  cambio(accion);
  if (!seco) writeFileSync(archivo, texto);
}

const comandos = {
  /** Imprime angular | nest | express | desconocido. */
  'detectar-stack'([destino]) {
    const { datos: pkg } = leerJson(path.join(destino, 'package.json'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    if (existsSync(path.join(destino, 'angular.json'))) console.log('angular');
    else if (deps['@nestjs/core']) console.log('nest');
    else if (deps.express) console.log('express');
    else console.log('desconocido');
  },

  /** Imprime module | commonjs según package.json. */
  'tipo-modulo'([destino]) {
    const { datos: pkg } = leerJson(path.join(destino, 'package.json'));
    console.log(pkg.type === 'module' ? 'module' : 'commonjs');
  },

  /** Anexa la sección de pruebas a la constitution, antes de "## Governance" (o "## Gobernanza"). */
  constitucion([archivo, fuente]) {
    if (!existsSync(archivo)) decir(`AVISO: no existe ${archivo}; se creará solo con la sección de pruebas`);
    ponerBloque(archivo, fuente, /^##\s+(Governance|Gobernanza)\b.*$/m);
  },

  /** Anexa el bloque al final del archivo (p. ej. .github/copilot-instructions.md). */
  bloque([archivo, fuente]) {
    ponerBloque(archivo, fuente, null);
  },

  /** Fija los scripts npm del kit en package.json. */
  scripts([destino, fuente]) {
    const archivo = path.join(destino, 'package.json');
    const { datos: pkg } = leerJson(archivo);
    const nuevos = JSON.parse(readFileSync(fuente, 'utf8'));
    pkg.scripts ??= {};
    let cambios = 0;
    for (const [nombre, valor] of Object.entries(nuevos)) {
      const antes = pkg.scripts[nombre];
      if (antes === valor) {
        decir(`= script ${nombre} (sin cambios)`);
        continue;
      }
      cambio(antes === undefined ? `script ${nombre}: "${valor}"` : `script ${nombre}: "${antes}" → "${valor}"`);
      pkg.scripts[nombre] = valor;
      cambios++;
    }
    if (cambios) escribirJson(archivo, pkg);
  },

  /** Lista los paquetes a agregar (todos los "+") o a quitar (los "-" presentes en package.json). */
  deps([destino, fuente, modo]) {
    const { datos: pkg } = leerJson(path.join(destino, 'package.json'));
    const presentes = { ...pkg.dependencies, ...pkg.devDependencies };
    const lineas = readFileSync(fuente, 'utf8').split('\n').map((l) => l.trim());
    const salida = [];
    for (const linea of lineas) {
      if (modo === 'agregar' && linea.startsWith('+ ')) salida.push(linea.slice(2).trim());
      if (modo === 'quitar' && linea.startsWith('- ')) {
        const nombre = linea.slice(2).trim();
        if (presentes[nombre]) salida.push(nombre);
      }
    }
    console.log(salida.join(' '));
  },

  /** Angular: tsconfig.spec.json para Jest (tipos jest en vez de jasmine, CommonJS e incluye setup-jest.ts). */
  'tsconfig-spec-jest'([destino]) {
    const archivo = path.join(destino, 'tsconfig.spec.json');
    if (!existsSync(archivo)) {
      decir('AVISO: no existe tsconfig.spec.json; créalo para Jest (types: ["jest"])');
      return;
    }
    const { datos: cfg, teniaComentarios } = leerJson(archivo);
    cfg.compilerOptions ??= {};
    const co = cfg.compilerOptions;
    const tipos = unicos([...(co.types ?? []).filter((t) => t !== 'jasmine'), 'jest']);
    const deseado = { types: tipos, module: 'CommonJS', moduleResolution: 'node10', esModuleInterop: true, verbatimModuleSyntax: false };
    for (const [clave, valor] of Object.entries(deseado)) {
      if (JSON.stringify(co[clave]) !== JSON.stringify(valor)) {
        cambio(`tsconfig.spec.json compilerOptions.${clave}: ${JSON.stringify(co[clave])} → ${JSON.stringify(valor)}`);
        co[clave] = valor;
      }
    }
    const include = cfg.include ?? ['src/**/*.spec.ts', 'src/**/*.d.ts'];
    if (!include.includes('setup-jest.ts')) {
      cambio('tsconfig.spec.json include: + setup-jest.ts');
      cfg.include = [...include, 'setup-jest.ts'];
    }
    escribirJson(archivo, cfg, teniaComentarios);
  },

  /** Angular: quita los targets "test" de angular.json que usan Karma (ng test deja de existir; se usa npm test). */
  'angular-sin-karma'([destino]) {
    const archivo = path.join(destino, 'angular.json');
    const { datos: cfg, teniaComentarios } = leerJson(archivo);
    let cambios = 0;
    for (const [nombre, proyecto] of Object.entries(cfg.projects ?? {})) {
      const test = proyecto.architect?.test;
      if (test && /karma/i.test(test.builder ?? '')) {
        cambio(`angular.json: se quita projects.${nombre}.architect.test (${test.builder})`);
        delete proyecto.architect.test;
        cambios++;
      }
    }
    if (cambios) escribirJson(archivo, cfg, teniaComentarios);
    else decir('= angular.json sin targets de Karma');
  },

  /** Nest: excluye tests/ y playwright.config.ts del build (tsconfig.build.json). */
  'nest-build-excluir'([destino]) {
    const archivo = path.join(destino, 'tsconfig.build.json');
    if (!existsSync(archivo)) {
      decir('AVISO: no existe tsconfig.build.json; verifica que tests/ no llegue a dist/');
      return;
    }
    const { datos: cfg, teniaComentarios } = leerJson(archivo);
    const antes = cfg.exclude ?? [];
    const despues = unicos([...antes, 'tests', 'playwright.config.ts']);
    if (despues.length === antes.length) {
      decir('= tsconfig.build.json ya excluye tests/ y playwright.config.ts');
      return;
    }
    cambio(`tsconfig.build.json exclude: + ${despues.filter((e) => !antes.includes(e)).join(', ')}`);
    cfg.exclude = despues;
    escribirJson(archivo, cfg, teniaComentarios);
  },
};

if (!comandos[comando]) {
  console.error(`Comando desconocido: ${comando}. Disponibles: ${Object.keys(comandos).join(', ')}`);
  process.exit(1);
}
comandos[comando](args);
