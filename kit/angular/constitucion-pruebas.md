<!-- kit-pruebas:inicio -->
## Pruebas (kit SDD · Angular 20)

> Sección anexada por `kit/instalar.sh` (preset `sdd-angular`). Se reemplaza completa al reinstalar el kit: los cambios se hacen en el kit, no aquí.

### P1. Pruebas obligatorias

Toda funcionalidad lleva tests Jest y Playwright. El orden entre tests e implementación es el que define speckit (`/speckit-tasks` y `/speckit-implement`).

### P2. Un test Playwright por escenario

Cada escenario de aceptación `ESC-US<n>-<nn>` de `spec.md` tiene al menos un test Playwright en `tests/<###-funcionalidad>/`, con los tags `@spec-###` y `@ESC-US<n>-<nn>`. Los tests Playwright viven siempre en `tests/`. En esta APP los tests son de UI en Chromium: el proyecto `ui-mock` usa respuestas simuladas según `contracts/` y `ui-integracion` usa el API real cuando `API_URL` está definida.

### P3. Unitarios con Jest junto al código

La lógica de negocio (services, pipes, guards, validadores y componentes con lógica) se prueba con Jest en `src/**/*.spec.ts`.

### P4. Tests en español

`describe` y `test`/`it` se escriben en español con el formato "<Actor> debe <acción>" (p. ej. "Usuario debe hacer login"). En Playwright, cada `expect` lleva también su mensaje en español. Los identificadores de código siguen en inglés.

### P5. Datos de prueba

- Los registros vienen precargados en el ambiente y son de solo lectura: ningún test los crea, modifica ni borra.
- Sus referencias están en `tests/datos/<###-funcionalidad>/datos.json` y se leen con la fixture `datos`.
- Los datos únicos se generan con las fábricas de `tests/datos/fabricas/` y llevan el prefijo `e2e-`.
- Credenciales y URLs solo en `tests/.env`, que no se versiona.

### P6. Verde o no está terminado

Una tarea de implementación no está terminada si fallan el build, Jest o Playwright. Está prohibido borrar, saltar o debilitar aserciones para que un test pase.

### Comandos

- Unitarios: `npm test`
- E2E: `npm run test:e2e`
   - Solo mocks: `npm run test:e2e:mock` · Solo integración (requiere `API_URL`): `npm run test:e2e:int`
<!-- kit-pruebas:fin -->
