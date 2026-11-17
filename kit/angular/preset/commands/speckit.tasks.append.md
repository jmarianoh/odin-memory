
## Reglas del kit para tasks (preset sdd-angular)

Estas reglas prevalecen sobre las anteriores si hay conflicto.

1. **Tests obligatorios.** Genera tareas de test para todas las historias aunque la spec no las pida; esta regla reemplaza a "Tests are OPTIONAL". Respeta el orden entre tests e implementación que definen las reglas y la plantilla de arriba.
2. **Sección de tests de cada historia**, según las "Convenciones del kit de pruebas" de la plantilla:
   - una tarea de datos (`tests/datos/<###-funcionalidad>/datos.json`) y, si la historia consume endpoints, los mocks de `ui-mock` en `tests/datos/<###-funcionalidad>/mocks/` según `contracts/`;
   - al menos una tarea Playwright por cada `ESC-*` de la historia, en `tests/<###-funcionalidad>/`, con el ID del escenario en la descripción;
   - tareas Jest para la lógica de negocio de la historia, en `src/**/*.spec.ts`.
3. **Cobertura completa.** Antes de escribir `tasks.md`, verifica que cada `ESC-*` de spec.md aparece en al menos una tarea Playwright. Si falta alguno, agrégalo.
4. **Sin pruebas de contrato separadas.** No generes tareas "contract test" (Pact u otras herramientas). Cada contrato de `contracts/` queda verificado con los mocks de `ui-mock` (que deben respetar `contracts/`) y, cuando hay `API_URL`, con el proyecto `ui-integracion` contra el API real.
5. **Rutas del kit.** `tests/` es solo para Playwright, con `tests/datos/` y `tests/fixtures/` para datos y fixtures; Jest va en `src/**/*.spec.ts`. No uses `tests/contract/`, `tests/integration/` ni `tests/unit/`.
6. **Fase final obligatoria.** La última fase es "Ejecución de la suite completa" de la plantilla, después de Polish.
7. **Setup.** Si falta `tests/fixtures/api-mock.ts` o `playwright.config.ts`, el kit no está instalado: agrega en la fase Setup una tarea que lo indique y detente a avisar.
