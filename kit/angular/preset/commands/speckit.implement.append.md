
## Reglas del kit para implement (preset sdd-angular)

Estas reglas prevalecen sobre las anteriores si hay conflicto. No cambian el orden de ejecución entre tests e implementación que definen las reglas de arriba.

1. **Comandos del stack (Angular 20).**
   - Unitarios: `npm test`
   - E2E: `npm run test:e2e`
   - Solo mocks: `npm run test:e2e:mock` · Solo integración (requiere `API_URL`): `npm run test:e2e:int`
2. **Verde para cerrar.** Marca `[X]` una tarea de implementación solo cuando sus tests Jest y Playwright están en verde. Una tarea de test se marca `[X]` cuando el test está escrito y se ejecutó.
3. **No debilitar tests.** Prohibido borrar, saltar (`.skip`, `.only`, `xit`, `test.fixme`), comentar o aflojar aserciones para que un test pase. Si la spec y el código no calzan, detente y reporta la diferencia.
4. **Tests en español.** `describe` y `test`/`it` en español con el formato "<Actor> debe <acción>". En Playwright, cada `expect` lleva además su mensaje en español como segundo argumento. Los identificadores de código siguen en inglés.
   ```ts
   import { test, expect } from '../fixtures/api-mock';
   import { variableDeEntorno } from '../fixtures/datos';

   test('Usuario debe hacer login', { tag: ['@spec-001', '@ESC-US1-01'] }, async ({ page, datos, apiMock }) => {
     await apiMock.usar('sesion-ok');
     await page.goto('/login');
     await page.getByLabel('Usuario').fill(datos.usuarioValido.usuario);
     await page.getByLabel('Clave').fill(variableDeEntorno('CLAVE_PRUEBA'));
     await page.getByRole('button', { name: 'Ingresar' }).click();
     await expect(page.getByRole('heading', { name: 'Inicio' }), 'El usuario debe llegar a la página de inicio').toBeVisible();
   });
   ```

   En Jest el mensaje va en el título del `it` (Jest no acepta mensaje en `expect`):
   ```ts
   describe('AuthService', () => {
     it('debe rechazar una clave vacía', () => {
       expect(() => service.validarClave('')).toThrow();
     });
   });
   ```
5. **Tags.** Cada test Playwright lleva `{ tag: ['@spec-###', '@ESC-USn-nn'] }` con el número de la spec y el ID del escenario que cubre.
6. **Datos de prueba.**
   - Los registros precargados del ambiente son de solo lectura: ningún test los modifica ni los borra.
   - Sus referencias van en `tests/datos/<###-funcionalidad>/datos.json` y se leen con la fixture `datos`; nunca se escriben a mano dentro del test.
   - Los datos únicos (inputs, payloads) salen de `tests/datos/fabricas/` (fixture `fabricas`) con prefijo `e2e-`.
   - Credenciales y URLs solo en `tests/.env` (no versionado), leídas con `variableDeEntorno('NOMBRE')`. Nunca en el código ni en `datos.json`.
7. **Angular.**
   - El proyecto `ui-mock` registra los mocks de `tests/datos/<###-funcionalidad>/mocks/` con la fixture `apiMock` (`tests/fixtures/api-mock.ts`). Los mocks deben respetar `specs/<###-funcionalidad>/contracts/`.
   - `ui-integracion` corre los mismos tests contra el API real; solo se activa si `API_URL` está definida en `tests/.env`. En ese modo `apiMock.usar(...)` no registra nada.
   - Antes de escribir un test de UI, usa la skill `playwright-cli` para abrir la pantalla y obtener los locators. Prefiere `getByRole`, `getByLabel` y `getByText` a los selectores CSS.
   - Jest: componentes con `TestBed`; services que llaman HTTP con `provideHttpClientTesting` y `HttpTestingController`.
8. **Reporte final.** Al terminar informa: comandos ejecutados, tests Jest y Playwright pasados y fallidos, escenarios `ESC-*` cubiertos y la ruta `playwright-report/index.html`.
