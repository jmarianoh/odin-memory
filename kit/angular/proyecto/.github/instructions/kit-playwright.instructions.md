---
applyTo: "tests/**/*.spec.ts,playwright.config.ts"
---

# Tests Playwright (kit SDD · Angular 20)

- Viven siempre en `tests/`: `tests/<###-funcionalidad>/<flujo>.ui.spec.ts`. Los de los ejemplos del template, en `tests/ejemplos/`; los de regresión de bugs, en `tests/bugs/`.
- Tipo de prueba: UI en navegador (Chromium).
- Un test por escenario `ESC-USn-nn` de `spec.md`, con `{ tag: ['@spec-###', '@ESC-USn-nn'] }`.
- Título en español con el formato "<Actor> debe <acción>" (p. ej. `test('Usuario debe hacer login', ...)`).
- Cada `expect` lleva su mensaje en español como segundo argumento: `expect(valor, 'El pago debe quedar registrado').toBe(...)`.
- Importa `test` y `expect` desde `tests/fixtures/api-mock.ts` (incluye `datos`, `fabricas` y `apiMock`).
- En `ui-mock`, registra las respuestas con `await apiMock.usar('<nombre-del-mock>')` antes de navegar.
- Usa la skill `playwright-cli` para obtener locators. Prefiere `getByRole`, `getByLabel` y `getByText`.
- Datos: con las fixtures `datos` y `fabricas` (ver `kit-datos-prueba.instructions.md`). Nada de valores de registros ni credenciales escritos en el test.
- Prohibido `test.skip`, `test.only`, `test.fixme` o aflojar aserciones para que un test pase.
- Comando: `npm run test:e2e`. Reporte HTML en `playwright-report/index.html`.
