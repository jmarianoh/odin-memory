
---

## Convenciones del kit de pruebas *(obligatorio · preset sdd-express · prevalecen sobre lo anterior si hay conflicto)*

- **Tests obligatorios**: en este proyecto los tests NO son opcionales. Ignora "Tests are OPTIONAL" y "(OPTIONAL - only if tests requested)" de arriba: cada historia lleva su sección de tests. El orden entre tests e implementación es el que ya define esta plantilla.
- **Qué lleva la sección de tests de cada historia**:
  1. **Datos**: `tests/datos/<###-funcionalidad>/datos.json` con las referencias a los registros precargados que usan los escenarios de la historia.
  2. **Playwright**: al menos un test por cada escenario `ESC-USn-nn` de la historia, en `tests/<###-funcionalidad>/<flujo>.api.spec.js`, con el ID del escenario en la descripción de la tarea.
  3. **Jest**: tests unitarios de la lógica de negocio de la historia en `src/**/*.test.js`, junto al archivo que prueban.
- **Sin pruebas de contrato separadas**: no generes tareas de "contract test" (Pact u otras). Cada contrato de `contracts/` queda verificado con los tests Playwright de API de los escenarios, que verifican status y cuerpo de cada endpoint contra `contracts/`.
- **Rutas reales**: reemplaza las rutas de ejemplo de arriba (`tests/contract/`, `tests/integration/`, `tests/unit/`, archivos `.py`) por las de este kit.
- **Formato de los tests**: títulos en español "<Actor> debe <acción>"; tags `@spec-###` y `@ESC-USn-nn` en Playwright.

### Ejemplo de la sección de tests de una historia (Express 5 (JavaScript ESM))

- [ ] T010 [P] [US1] Registrar en tests/datos/001-pagos/datos.json el cliente precargado que usan ESC-US1-01 y ESC-US1-02
- [ ] T011 [US1] Test Playwright "Cliente debe registrar un pago válido" (ESC-US1-01) en tests/001-pagos/pagos.api.spec.js
- [ ] T012 [US1] Test Playwright "Cliente debe recibir 400 con monto negativo" (ESC-US1-02) en tests/001-pagos/pagos.api.spec.js
- [ ] T013 [P] [US1] Tests Jest de la regla de montos en src/services/pagos.service.test.js

---

## Fase final: Ejecución de la suite completa *(obligatoria, siempre la última, después de Polish)*

- [ ] TXXX Ejecutar `npm test` y dejar todos los tests Jest en verde
- [ ] TXXX Ejecutar `npm run test:e2e` y dejar todos los tests Playwright en verde
- [ ] TXXX Verificar que cada `ESC-*` de spec.md tiene su test (buscar `@ESC-` en `tests/<###-funcionalidad>/`) y reportar la ruta de `playwright-report/index.html`
