
## Reglas del kit para implement (preset sdd-express)

Estas reglas prevalecen sobre las anteriores si hay conflicto. No cambian el orden de ejecución entre tests e implementación que definen las reglas de arriba.

1. **Comandos del stack (Express 5 (JavaScript ESM)).**
   - Unitarios: `npm test`
   - E2E: `npm run test:e2e`
2. **Verde para cerrar.** Marca `[X]` una tarea de implementación solo cuando sus tests Jest y Playwright están en verde. Una tarea de test se marca `[X]` cuando el test está escrito y se ejecutó.
3. **No debilitar tests.** Prohibido borrar, saltar (`.skip`, `.only`, `xit`, `test.fixme`), comentar o aflojar aserciones para que un test pase. Si la spec y el código no calzan, detente y reporta la diferencia.
4. **Tests en español.** `describe` y `test`/`it` en español con el formato "<Actor> debe <acción>". En Playwright, cada `expect` lleva además su mensaje en español como segundo argumento. Los identificadores de código siguen en inglés.
   ```js
   import { test, expect } from '../fixtures/datos.js';

   test('Cliente debe registrar un pago válido', { tag: ['@spec-001', '@ESC-US1-01'] }, async ({ request, datos, fabricas }) => {
     const respuesta = await request.post('/pagos', {
       data: { clienteId: datos.clienteActivo.id, monto: 1000, glosa: fabricas.textoUnico('pago') },
     });
     expect(respuesta.status(), 'El API debe responder 201 al registrar el pago').toBe(201);
     expect(await respuesta.json(), 'El pago debe quedar asociado al cliente').toMatchObject({ clienteId: datos.clienteActivo.id });
   });
   ```

   En Jest el mensaje va en el título del `it` (Jest no acepta mensaje en `expect`):
   ```js
   import { describe, it, expect } from '@jest/globals';
   import { validarMonto } from './pagos.service.js';

   describe('validarMonto', () => {
     it('debe rechazar un monto negativo', () => {
       expect(() => validarMonto(-1)).toThrow();
     });
   });
   ```
5. **Tags.** Cada test Playwright lleva `{ tag: ['@spec-###', '@ESC-USn-nn'] }` con el número de la spec y el ID del escenario que cubre.
6. **Datos de prueba.**
   - Los registros precargados del ambiente son de solo lectura: ningún test los modifica ni los borra.
   - Sus referencias van en `tests/datos/<###-funcionalidad>/datos.json` y se leen con la fixture `datos`; nunca se escriben a mano dentro del test.
   - Los datos únicos (inputs, payloads) salen de `tests/datos/fabricas/` (fixture `fabricas`) con prefijo `e2e-`.
   - Credenciales y URLs solo en `tests/.env` (no versionado), leídas con `variableDeEntorno('NOMBRE')`. Nunca en el código ni en `datos.json`.
7. **Express (ESM).**
   - Unitarios en `src/**/*.test.js`. Importa `jest` (y si quieres `describe`, `it`, `expect`) desde `@jest/globals`. Para mockear un módulo ESM usa `jest.unstable_mockModule(...)` antes del `await import(...)` del módulo bajo prueba.
   - Los tests Playwright usan el fixture `request` contra `baseURL`; la app la levanta `webServer` de `playwright.config.js` cuando `BASE_URL` es local. Verifica status y cuerpo según `contracts/`.
   - Todo el código y los tests usan `import`/`export` con extensión `.js` explícita en las rutas relativas.
8. **Reporte final.** Al terminar informa: comandos ejecutados, tests Jest y Playwright pasados y fallidos, escenarios `ESC-*` cubiertos y la ruta `playwright-report/index.html`.
