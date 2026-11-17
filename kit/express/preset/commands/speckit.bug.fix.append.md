
## Reglas del kit para bug-fix (preset sdd-express)

Estas reglas prevalecen sobre las anteriores si hay conflicto.

1. **Test de regresión obligatorio.**
   - Jest en `src/**/*.test.js`, junto al código corregido, que falle con el bug y pase con el fix.
   - Además, Playwright en `tests/bugs/<slug>.api.spec.js` si el bug es visible desde el API, con título en español y tag `@bug-<slug>`. Si el bug afecta un escenario de una spec, agrega también su `@ESC-*`.
2. **Ejecución.** Corre `npm test` y `npm run test:e2e` y registra el resultado en `fix.md`.
3. **Mismas reglas que implement.** Tests en español, datos precargados de solo lectura, fábricas con prefijo `e2e-`, nada de secretos en el código.
4. **No debilitar tests.** No borres, saltes ni aflojes tests existentes para que el fix pase.
