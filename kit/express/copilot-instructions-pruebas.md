<!-- kit-pruebas:inicio -->
## Pruebas (kit SDD · Express 5 (JavaScript ESM))

> Bloque anexado por `kit/instalar.sh`. Se reemplaza completo al reinstalar el kit.

- **Flujo**: speckit (`/speckit-specify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-implement`) con el preset `sdd-express`. Los tests son obligatorios y su orden respecto del código es el que define speckit.
- **Unitarios (Jest)**: `src/**/*.test.js`, junto al código. Comando: `npm test`.
- **E2E (Playwright)**: siempre en `tests/`. API HTTP con el fixture `request` de Playwright (sin navegador). Comando: `npm run test:e2e`.
- **Trazabilidad**: un test Playwright por escenario `ESC-USn-nn` de `spec.md`, en `tests/<###-funcionalidad>/`, con tags `@spec-###` y `@ESC-USn-nn`.
- **Idioma**: títulos de `describe`/`test`/`it` en español ("Usuario debe hacer login"); en Playwright, también el mensaje de cada `expect`.
- **Datos de prueba**: referencias a registros precargados (solo lectura) en `tests/datos/<###-funcionalidad>/datos.json` (fixture `datos`); datos únicos con `tests/datos/fabricas/` y prefijo `e2e-`; credenciales y URLs solo en `tests/.env`.
- **Prohibido**: borrar, saltar o debilitar aserciones para que un test pase; secretos en el código o en `datos.json`.
- Reglas detalladas: `.github/instructions/kit-jest.instructions.md`, `kit-playwright.instructions.md` y `kit-datos-prueba.instructions.md`.
<!-- kit-pruebas:fin -->
