import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Caso = {
  id: string;
  escenario: string;
  tipo: string;
  precondicion: string;
  descripcion: string;
  pasos: { accion: string; validacion: string }[];
  esperado: string;
  dato?: string;
  perfil?: 'movil' | 'escritorio';
  soloMock?: boolean;
  noImpacto?: string[];
  manual?: string;
};

export type Plan = {
  historia: string;
  funcionalidad: string;
  canal?: string;
  producto?: string;
  iniciativa?: string;
  disenador?: string;
  casos: Caso[];
};

const texto = (s: unknown) => typeof s === 'string' && !!s.trim();

export function leerPlan(feature: string): Plan {
  if (!/^[\w-]+$/.test(feature)) throw new Error('Carpeta de pruebas inválida');
  const ruta = join('tests', 'datos', feature, 'ppf.json');
  const plan: Plan = JSON.parse(readFileSync(ruta, 'utf8'));
  if (!texto(plan.historia) || !texto(plan.funcionalidad) || !Array.isArray(plan.casos) || !plan.casos.length)
    throw new Error('Falta historia, funcionalidad o casos en ' + ruta);
  const ids = new Set<string>();
  for (const c of plan.casos) {
    if (!/^[A-Z0-9]+_\d{4}_\d{4}_\d{4}$/.test(c.id) || ids.has(c.id) ||
        !/^ESC-US\d+-\d{2,}$/.test(c.escenario) ||
        ![c.tipo, c.precondicion, c.descripcion, c.esperado].every(texto) ||
        !Array.isArray(c.pasos) || !c.pasos.length || c.pasos.some(p => !texto(p.accion) || !texto(p.validacion)) ||
        (c.perfil !== undefined && !['movil', 'escritorio'].includes(c.perfil)) ||
        (c.manual !== undefined && !texto(c.manual)) ||
        (c.soloMock !== undefined && typeof c.soloMock !== 'boolean'))
      throw new Error('Caso incompleto, inválido o duplicado en ' + ruta + ' ' + c.id);
    if (c.noImpacto !== undefined && (c.soloMock || c.manual || c.perfil === 'movil' ||
        !Array.isArray(c.noImpacto) || !c.noImpacto.length ||
        c.noImpacto.some(op => !/^(GET|POST|PUT|PATCH|DELETE) \/[^?#\s]+$/.test(op))))
      throw new Error('No impacto requiere operaciones reales ejecutables en escritorio para ' + c.id);
    ids.add(c.id);
  }
  return plan;
}

// El catálogo del PPF también define la selección de tests. Evita mantener dos listas de tags.
export function casosDe(feature: string) {
  const plan = leerPlan(feature);
  return (id: string) => {
    const c = plan.casos.find(c => c.id === id);
    if (!c || c.manual) throw new Error('Caso automático inexistente en ' + feature + ' ' + id);
    const tag = ['@spec-' + feature.split('-')[0], '@' + c.escenario];
    if (c.noImpacto) tag.push('@no-impacto');
    if (c.soloMock) tag.push('@solo-mock');
    if (c.perfil) tag.push('@' + c.perfil);
    return {
      tag,
      annotation: [
        { type: 'caso', description: id },
        ...(c.noImpacto ?? []).map(description => ({ type: 'operacion', description })),
      ],
    };
  };
}
