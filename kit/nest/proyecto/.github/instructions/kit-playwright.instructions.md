---
applyTo: "tests/**/*.spec.ts,playwright.config.ts"
---

# Tests Playwright (kit SDD · NestJS 10)

- Viven siempre en `tests/`: `tests/<###-funcionalidad>/<flujo>.api.spec.ts`. Los de los ejemplos del template, en `tests/ejemplos/`; los de regresión de bugs, en `tests/bugs/`.
- Tipo de prueba: API HTTP con el fixture `request` de Playwright (sin navegador).
- Un test por escenario `ESC-USn-nn` de `spec.md`, con `{ tag: ['@spec-###', '@ESC-USn-nn'] }`.
- Título en español con el formato "<Actor> debe <acción>" (p. ej. `test('Usuario debe hacer login', ...)`).
- Cada `expect` lleva su mensaje en español como segundo argumento: `expect(valor, 'El pago debe quedar registrado').toBe(...)`.
- Importa `test` y `expect` desde `tests/fixtures/datos.ts` (incluye `datos` y `fabricas`).
- Usa el fixture `request` de Playwright; verifica `status()` y el cuerpo según `contracts/`.
- No hace falta navegador: los tests de API no instalan ni abren Chromium.
- `tests/` está excluida de `tsconfig.build.json`: nada de `tests/` llega a `dist/`.
- Datos: con las fixtures `datos` y `fabricas` (ver `kit-datos-prueba.instructions.md`). Nada de valores de registros ni credenciales escritos en el test.
- Prohibido `test.skip`, `test.only`, `test.fixme` o aflojar aserciones para que un test pase.
- Comando: `npm run test:e2e`. Reporte HTML en `playwright-report/index.html`.
