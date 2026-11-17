import { test, expect } from '../fixtures/datos.js';

// Kit SDD · ejemplo base. Verifica que el servicio levanta y responde.
// Al instalar el kit, el agente agrega en esta carpeta un test por cada endpoint de ejemplo del template.
test.describe('Ejemplos del template', () => {
  test('Consumidor debe obtener respuesta del servicio', { tag: ['@ejemplo'] }, async ({ request, datos }) => {
    const respuesta = await request.get(datos.rutaSalud);
    expect(respuesta.status(), 'El servicio debe responder sin errores de servidor').toBeLessThan(500);
  });
});
