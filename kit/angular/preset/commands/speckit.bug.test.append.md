
## Reglas del kit para bug-test (preset sdd-angular)

Estas reglas prevalecen sobre las anteriores si hay conflicto.

1. La verificación ejecuta el test de regresión (`npm run test:e2e -- --grep @bug-<slug>` si existe en Playwright, y su test Jest) y después las suites completas `npm test` y `npm run test:e2e`.
2. `test.md` registra los comandos, el resultado de cada suite, la ruta y el título del test de regresión, y la ruta de `playwright-report/index.html`.
3. El veredicto solo puede ser `verified` si el test de regresión pasa y el resto de las suites siguen en verde.
