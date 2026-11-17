<!-- kit-pruebas:inicio -->
## Pruebas (kit SDD · Express 5 (JavaScript ESM))

> Sección anexada por `kit/instalar.sh` (preset `sdd-express`). Se reemplaza completa al reinstalar el kit: los cambios se hacen en el kit, no aquí.

### P1. Pruebas obligatorias

Toda funcionalidad lleva tests Jest y Playwright. El orden entre tests e implementación es el que define speckit (`/speckit-tasks` y `/speckit-implement`).

### P2. Un test Playwright por escenario

Cada escenario de aceptación `ESC-US<n>-<nn>` de `spec.md` tiene al menos un test Playwright en `tests/<###-funcionalidad>/`, con los tags `@spec-###` y `@ESC-US<n>-<nn>`. Los tests Playwright viven siempre en `tests/`. En este servicio los tests son de API HTTP con el fixture `request` de Playwright y verifican status y cuerpo según `contracts/`.

### P3. Unitarios con Jest junto al código

La lógica de negocio (servicios, handlers, middlewares, validadores y utilidades) se prueba con Jest en `src/**/*.test.js`.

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
<!-- kit-pruebas:fin -->
