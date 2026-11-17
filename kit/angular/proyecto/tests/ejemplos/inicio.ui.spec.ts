import { test, expect } from '../fixtures/api-mock';

// Kit SDD · ejemplo base. Verifica que la app levanta y muestra su página de inicio.
// Al instalar el kit, el agente agrega en esta carpeta un test por cada pantalla de ejemplo del template.
test.describe('Ejemplos del template', () => {
  test('Usuario debe ver la página de inicio', { tag: ['@ejemplo'] }, async ({ page, datos }) => {
    const respuesta = await page.goto(datos.rutaInicio);
    expect(respuesta?.ok(), 'La aplicación debe responder al abrir la página de inicio').toBeTruthy();
    await expect(page.locator('body'), 'La página de inicio debe mostrar contenido').not.toBeEmpty();
  });
});
