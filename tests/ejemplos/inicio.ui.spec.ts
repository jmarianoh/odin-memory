import { test, expect } from '../fixtures/api-mock';
import { casosDe } from '../fixtures/ppf';

const caso = casosDe('ejemplos');

test.describe('Carga de la página de inicio', { tag: '@ejemplo' }, () => {
  test('Usuario debe cargar la página de inicio', caso('WEB_0001_0000_0001'), async ({ page, datos }) => {
    await test.step('Paso 01 · Abrir la ruta inicial', async () => {
      const respuesta = await page.goto(datos.rutaInicio, { waitUntil: 'domcontentloaded' });
      expect(respuesta?.ok(), 'La aplicación debe responder al abrir la página de inicio').toBeTruthy();
    });
    await test.step('Paso 02 · Revisar la portada', async () => {
      await expect(page.getByRole('heading', { name: 'ejemplo-angular-web-app' }), 'La página debe mostrar el título de la aplicación').toBeVisible();
      await expect(page.getByRole('list', { name: 'Etapas del flujo' }), 'La página debe mostrar las etapas del flujo').toBeVisible();
    });
  });

  test('Usuario debe ver la portada al girar el móvil', caso('WEB_0001_0000_0002'), async ({ page, datos }) => {
    await test.step('Paso 01 · Revisar en vertical y horizontal', async () => {
      await page.goto(datos.rutaInicio);
      const { width, height } = page.viewportSize()!;
      for (const dimensiones of [{ width, height }, { width: height, height: width }]) {
        await page.setViewportSize(dimensiones);
        await expect(page.getByRole('heading', { name: 'ejemplo-angular-web-app' }), 'El título permanece visible').toBeVisible();
        await expect(page.getByRole('list', { name: 'Etapas del flujo' }), 'Se conservan las etapas').toBeVisible();
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth),
          { message: 'La portada cabe en el ancho disponible' }).toBeLessThanOrEqual(dimensiones.width);
      }
    });
  });
});
