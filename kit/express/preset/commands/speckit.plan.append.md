
## Reglas del kit para plan (preset sdd-express)

Estas reglas prevalecen sobre las anteriores si hay conflicto.

1. **Technical Context → Testing.** Escribe: "Jest en modo ESM (unitarios en src/**/*.test.js, node --experimental-vm-modules) · Playwright API con el fixture request (tests/, proyecto api)". No lo marques como NEEDS CLARIFICATION.
2. **Estrategia de pruebas.** Completa la sección "Estrategia de pruebas" de la plantilla con una fila por cada `ESC-*` de spec.md (ninguno puede quedar fuera) y la lógica de negocio que cubrirá Jest.
3. **Datos de prueba.** Completa la sección "Datos de prueba" con el registro precargado que necesita cada escenario. Los datos precargados son de solo lectura; si un escenario necesita crear algo, indícalo y usa una fábrica de `tests/datos/fabricas/` con prefijo `e2e-`.
4. **contracts/.** genera en `contracts/` la definición (OpenAPI) de cada endpoint nuevo o modificado, con sus respuestas de éxito y error. Los tests Playwright de API verifican status y cuerpo contra esa definición.
5. **quickstart.md.** Incluye los comandos `npm test` y `npm run test:e2e`, y cómo crear `tests/.env` a partir de `tests/.env.example`.
6. **Project Structure.** El árbol debe mostrar `tests/<###-funcionalidad>/`, `tests/datos/<###-funcionalidad>/` y los tests Jest junto al código (`src/**/*.test.js`). Quita de la plantilla las carpetas `tests/contract/`, `tests/integration/` y `tests/unit/`.
7. **Constitution Check.** Valida también la sección "Pruebas" de la constitution (bloque `kit-pruebas`).
