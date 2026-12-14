import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import JSZip from 'jszip';
import { DOMParser, XMLSerializer, type Document, type Element } from '@xmldom/xmldom';
import type { Caso, Plan } from '../fixtures/ppf';

export type Fila = {
  caso: Caso;
  estado: 'Aprobado' | 'Rechazado' | 'Por Ejecutar' | 'No Ejecutado por Ambiente';
  nota: string;
  fecha?: Date;
  evidencia?: string;
};

const todos = (n: Document | Element, nombre: string) => Array.from(n.getElementsByTagName(nombre));
const fechaExcel = (fecha: Date) =>
  Date.parse(fecha.toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' })) / 86400000 + 25569;

function escribir(c: Element, valor?: string | number) {
  if (!c || todos(c, 'f').length) throw new Error('Celda de plantilla PPF inválida');
  c.textContent = '';
  c.removeAttribute('t');
  if (valor == null || valor === '') return;
  const crear = (tag: string) => c.ownerDocument!.createElementNS(c.namespaceURI, tag);
  if (typeof valor === 'number') {
    c.appendChild(crear('v')).textContent = String(valor);
    return;
  }
  if (valor.length > 32767) throw new Error('Texto demasiado largo para Excel en ' + c.getAttribute('r'));
  // Los datos de una historia se almacenan como texto, nunca como fórmulas.
  c.setAttribute('t', 'inlineStr');
  const t = c.appendChild(crear('is')).appendChild(crear('t')) as Element;
  t.setAttribute('xml:space', 'preserve');
  t.textContent = valor;
}

export async function exportar(dir: string, plan: Plan, dispositivo: string, filas: Fila[], inicio?: Date) {
  // Libro v17.30 depurado. Conservar catálogos, fórmulas, validaciones y estilos de la fila modelo.
  const zip = await JSZip.loadAsync(readFileSync(join(__dirname, 'plantilla-ppf.xlsx')));
  const leer = async (ruta: string) => new DOMParser().parseFromString(await zip.file(ruta)!.async('string'), 'application/xml');
  const hoja = 'xl/worksheets/sheet2.xml';
  const rel = 'xl/worksheets/_rels/sheet2.xml.rels';
  const doc = await leer(hoja);
  const libro = await leer('xl/workbook.xml');
  const relaciones = await leer(rel);
  const celdas = new Map(todos(doc, 'c').map(c => [c.getAttribute('r'), c]));
  const modelo = celdas.get('A18')?.parentNode as Element;
  if (!modelo || celdas.has('A19') || !filas.length) throw new Error('Se requiere plantilla PPF limpia y casos');
  const datos = modelo.parentNode!;
  datos.removeChild(modelo);
  const cabecera = {
    B4: plan.iniciativa, D4: plan.funcionalidad, B6: plan.canal, D6: dispositivo, B9: plan.disenador,
    K5: inicio && 'Playwright', I6: inicio && fechaExcel(inicio), I7: inicio && fechaExcel(new Date()),
  };
  for (const [ref, v] of Object.entries(cabecera)) escribir(celdas.get(ref)!, v);

  const links = doc.createElementNS(modelo.namespaceURI, 'hyperlinks');
  const ns = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  for (const [i, f] of filas.entries()) {
    const n = i + 18;
    const fila = modelo.cloneNode(true) as Element;
    fila.setAttribute('r', String(n));
    const c = f.caso;
    const pasos = c.pasos.map((p, j) => 'Paso ' + String(j + 1).padStart(2, '0') + ': ' + p.accion + '\nVA: ' + p.validacion);
    const valores = [
      c.tipo, plan.canal, dispositivo, c.precondicion, plan.producto, c.id, plan.funcionalidad,
      plan.historia + ' · ' + c.escenario, c.descripcion, pasos.join('\n'), c.esperado, c.dato, plan.disenador,
      f.estado, f.nota, f.fecha && fechaExcel(f.fecha), f.fecha && 'Playwright',
    ];
    for (const celda of todos(fila, 'c')) {
      const col = celda.getAttribute('r')!.replace(/\d+$/, '');
      celda.setAttribute('r', col + n);
      escribir(celda, valores['ABCDEFGHIJKLMNOPQ'.indexOf(col)]);
    }
    datos.appendChild(fila);
    if (f.evidencia) {
      const link = links.appendChild(doc.createElementNS(modelo.namespaceURI, 'hyperlink')) as Element;
      link.setAttribute('ref', 'O' + n);
      link.setAttributeNS(ns, 'r:id', 'ev' + n);
      const root = relaciones.documentElement!;
      const r = root.appendChild(relaciones.createElementNS(root.namespaceURI, 'Relationship')) as Element;
      r.setAttribute('Id', 'ev' + n);
      r.setAttribute('Type', ns + '/hyperlink');
      r.setAttribute('Target', f.evidencia);
      r.setAttribute('TargetMode', 'External');
    }
  }
  if (links.hasChildNodes()) doc.documentElement!.insertBefore(links, todos(doc, 'pageMargins')[0]);
  const fin = 17 + filas.length;
  todos(doc, 'dimension')[0].setAttribute('ref', 'A1:Q' + fin);
  todos(doc, 'autoFilter')[0].setAttribute('ref', 'A17:Q' + fin);
  for (const e of [...todos(doc, 'dataValidation'), ...todos(doc, 'conditionalFormatting')]) {
    e.setAttribute('sqref', e.getAttribute('sqref')!.replace(/([A-Q])18:\1\d+/g, (_, c) => c + '18:' + c + fin));
  }
  for (const e of todos(doc, 'xm:sqref')) if (e.textContent?.startsWith('N18:')) e.textContent = 'N18:N' + fin;
  for (const n of todos(libro, 'definedName')) {
    if (n.getAttribute('name') === '_xlnm._FilterDatabase' && n.getAttribute('localSheetId') === '1')
      n.textContent = "'Casos de Prueba'!$A$17:$Q$" + fin;
  }
  todos(libro, 'calcPr')[0].setAttribute('fullCalcOnLoad', '1');
  for (const f of todos(doc, 'f')) {
    const v = todos(f.parentNode as Element, 'v')[0];
    if (v) f.parentNode!.removeChild(v);
  }
  const xml = new XMLSerializer();
  zip.file(hoja, xml.serializeToString(doc));
  zip.file(rel, xml.serializeToString(relaciones));
  zip.file('xl/workbook.xml', xml.serializeToString(libro));
  mkdirSync(dir, { recursive: true });
  const archivo = join(dir, 'PPF.xlsx');
  writeFileSync(archivo, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  console.log('PPF', archivo);
}
