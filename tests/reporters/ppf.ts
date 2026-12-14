import { copyFileSync, mkdirSync, readdirSync, existsSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Reporter, FullConfig, Suite, TestCase } from '@playwright/test/reporter';
import { leerPlan, type Caso, type Plan } from '../fixtures/ppf';
import { exportar, type Fila } from './excel';

const formatos = new Map([['image/png', 'png'], ['image/jpeg', 'jpg'], ['video/webm', 'webm'], ['application/zip', 'zip']]);

// Contrastar los IDs de la estrategia ya escrita por /speckit-plan con el catálogo de implementación.
function validarEstrategia(feature: string, plan: Plan) {
  const archivo = join('specs', feature, 'plan.md');
  if (!existsSync(archivo)) return;
  const lineas = readFileSync(archivo, 'utf8').split(/\r?\n/);
  const tabla = lineas.findIndex(l => /^\s*\|\s*ID de caso\s*\|\s*FR\s*\|\s*Escenario\s*\|/i.test(l));
  if (tabla < 0) {
    console.warn('Sin tabla de casos en ' + archivo + '. Solo se contrastan catálogo y tests.');
    return;
  }
  const pendientes = new Map(plan.casos.map(c => [c.id, c.escenario]));
  for (const linea of lineas.slice(tabla + 2)) {
    if (!linea.trim().startsWith('|')) break;
    const [, id, , escenario] = linea.replace(/[`*]/g, '').split('|').map(s => s.trim());
    if (!pendientes.has(id) || pendientes.get(id) !== escenario)
      throw new Error('Caso ausente, duplicado o con escenario distinto en ' + archivo + ' ' + id);
    pendientes.delete(id);
  }
  if (pendientes.size) throw new Error('IDs fuera del plan en ' + feature + ' ' + [...pendientes.keys()].join(', '));
}

function resultado(dir: string, caso: Caso, test?: TestCase): Fila {
  const nota = [caso.noImpacto ? '@no-impacto ' + caso.noImpacto.join(', ') : '', caso.soloMock ? 'Solo mock' : ''];
  if (caso.perfil) nota.push('Solo ' + caso.perfil);
  if (test) nota.unshift(test.parent.project()!.name);
  if (caso.manual) nota.push('Manual · ' + caso.manual);
  const intentos = test?.results ?? [];
  const ultimo = intentos.at(-1);
  let evidencia: string | undefined;
  for (const r of intentos) {
    nota.push('Intento ' + (r.retry + 1) + ' · ' + r.status);
    const paso = r.steps.find(s => s.error && s.category === 'test.step');
    if (paso) nota.push(paso.title.match(/^Paso \d+/)?.[0] ?? 'Fallo en un paso');
    let i = 0;
    let primera: string | undefined;
    for (const a of r.attachments) {
      const ext = formatos.get(a.contentType);
      if (!ext || !a.path || !['screenshot', 'trace', 'video'].includes(a.name)) continue;
      const carpeta = 'evidencias/' + caso.id;
      mkdirSync(join(dir, carpeta), { recursive: true });
      const ruta = carpeta + '/' + (r.retry + 1) + '-' + (++i) + '.' + ext;
      copyFileSync(a.path, join(dir, ruta));
      nota.push(ruta);
      primera ??= ruta;
    }
    evidencia = primera ?? evidencia;
  }
  if (ultimo && !evidencia) nota.push('Sin adjuntos disponibles o autorizados');
  const completo = ultimo && !['skipped', 'interrupted'].includes(ultimo.status);
  const sinNavegador = ultimo?.errors.some(e => /^(Error: )?browserType\.launch:/.test(e.message ?? ''));
  if (sinNavegador) nota.push('No se pudo iniciar el navegador');
  return {
    caso,
    estado: !completo ? 'Por Ejecutar' : sinNavegador ? 'No Ejecutado por Ambiente' : ultimo.status === 'passed' ? 'Aprobado' : 'Rechazado',
    nota: nota.filter(Boolean).join('\n'),
    fecha: completo ? new Date(ultimo.startTime.getTime() + ultimo.duration) : undefined,
    evidencia,
  };
}

export default class Ppf implements Reporter {
  private suite!: Suite;
  private inicio = new Date();
  private diseno = process.argv.includes('--list') && process.argv.includes('--reporter=./tests/reporters/ppf.ts');

  onBegin(_: FullConfig, suite: Suite) {
    this.suite = suite;
  }

  async onEnd() {
    if (process.argv.includes('--list') && !this.diseno) return;
    try {
      await this.generar();
    } catch (error) {
      console.error('Error al generar PPF', (error as Error).message);
      return { status: 'failed' as const };
    }
  }

  private async generar() {
    const grupos = new Map<string, TestCase[]>();
    for (const test of this.suite.allTests()) {
      const proyecto = test.parent.project()!;
      const feature = relative(proyecto.testDir, test.location.file).split(sep)[0];
      if (feature === 'bugs' && !existsSync(join('tests', 'datos', feature, 'ppf.json'))) continue;
      if (!/^[\w-]+$/.test(feature)) throw new Error('Carpeta E2E inválida');
      const clave = feature + '/' + proyecto.name;
      if (!grupos.has(clave)) grupos.set(clave, []);
      grupos.get(clave)!.push(test);
    }
    const corrida = this.inicio.toISOString().replace(/:/g, '-') + '-' + process.pid;
    const raiz = join('results', 'ppf', corrida);
    const encontrados = new Map<string, Set<string>>();
    for (const [clave, tests] of grupos) {
      const [feature, proyecto] = clave.split('/');
      const plan = leerPlan(feature);
      const dir = join(raiz, proyecto, feature);
      const vistos = new Map<string, TestCase>();
      for (const test of tests) {
        const ids = test.annotations.filter(a => a.type === 'caso');
        const id = ids[0]?.description;
        const c = plan.casos.find(c => c.id === id);
        const operaciones = test.annotations.filter(a => a.type === 'operacion').map(a => a.description);
        if (ids.length !== 1 || !id || !c || c.manual || vistos.has(id) || test.expectedStatus !== 'passed' ||
            JSON.stringify(operaciones) !== JSON.stringify(c.noImpacto ?? []) ||
            !test.tags.includes('@spec-' + feature.split('-')[0]) || !test.tags.includes('@' + c.escenario) ||
            !!c.noImpacto !== test.tags.includes('@no-impacto') ||
            !!c.soloMock !== test.tags.includes('@solo-mock') ||
            (c.perfil === 'movil') !== test.tags.includes('@movil') ||
            (c.perfil === 'escritorio') !== test.tags.includes('@escritorio'))
          throw new Error('Revisa ID, duplicados y etiquetas de ' + clave + ' en ' + test.title);
        vistos.set(id, test);
      }
      if (this.diseno) {
        if (!encontrados.has(feature)) encontrados.set(feature, new Set());
        for (const id of vistos.keys()) encontrados.get(feature)!.add(id);
      } else {
        const filas = plan.casos.filter(c => vistos.has(c.id)).map(c => resultado(dir, c, vistos.get(c.id)));
        const dispositivo = String(tests[0].parent.project()!.metadata.dispositivo);
        await exportar(dir, plan, dispositivo, filas, this.inicio);
      }
    }
    if (this.diseno) {
      // Incluir catálogos sin ningún test para detectar también una funcionalidad completa omitida.
      for (const feature of readdirSync('tests/datos')) {
        if (!existsSync(join('tests', 'datos', feature, 'ppf.json'))) continue;
        const plan = leerPlan(feature);
        validarEstrategia(feature, plan);
        const faltantes = plan.casos.filter(c => !c.manual && !encontrados.get(feature)?.has(c.id));
        if (faltantes.length) throw new Error('Casos sin test en ' + feature + ' ' + faltantes.map(c => c.id).join(', '));
        await exportar(join(raiz, 'diseno', feature), plan, 'Según perfil', plan.casos.map(c => resultado('', c)));
      }
    }
  }
}
