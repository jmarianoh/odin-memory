---
applyTo: "src/**/*.test.js"
---

# Tests unitarios con Jest (kit SDD · Express 5 (JavaScript ESM))

- Los tests unitarios van junto al archivo que prueban: `src/**/*.test.js`. Nunca en `tests/` (esa carpeta es solo de Playwright).
- Cubren la lógica de negocio: servicios, handlers, middlewares, validadores y utilidades.
- `describe` con el nombre de la unidad; `it` en español con el formato "debe <resultado>" (p. ej. `it('debe rechazar un monto negativo', ...)`).
- Jest no acepta mensaje en `expect`: el mensaje va en el título del `it`.
- Un comportamiento por `it`. Sin dependencias de red, reloj ni orden entre tests.
- El proyecto es ESM: Jest corre con `node --experimental-vm-modules` (script `npm test`) y sin transformaciones (`transform: {}`).
- Importa `jest` desde `@jest/globals`. Para mockear módulos usa `jest.unstable_mockModule(...)` y después `await import(...)` del módulo bajo prueba.
- Rutas relativas con extensión `.js` explícita.
- Prohibido `.skip`, `.only`, `xit` o aflojar aserciones para que un test pase.
- Comando: `npm test`.
