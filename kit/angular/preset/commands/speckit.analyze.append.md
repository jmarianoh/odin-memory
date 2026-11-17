
## Reglas del kit para analyze (preset sdd-angular)

Agrega estas verificaciones al análisis. El comando sigue siendo de solo lectura.

| Verificación | Severidad |
|---|---|
| Un escenario `ESC-*` de spec.md sin tarea Playwright en tasks.md | HIGH |
| Una historia sin tareas Jest | HIGH |
| Un escenario que usa datos existentes y no aparece en la sección "Datos de prueba" de plan.md | HIGH |
| Una tarea de test con ruta fuera de las convenciones (`tests/<###-funcionalidad>/` para Playwright, `src/**/*.spec.ts` para Jest) | MEDIUM |
| Falta la fase final "Ejecución de la suite completa" en tasks.md | MEDIUM |
| Escenarios de aceptación sin ID `ESC-US<n>-<nn>` o con IDs repetidos | MEDIUM |
| Tareas de "contract test" separadas (Pact u otras) | LOW |

Incluye en el reporte una tabla de cobertura `ESC-*` → tarea Playwright.
