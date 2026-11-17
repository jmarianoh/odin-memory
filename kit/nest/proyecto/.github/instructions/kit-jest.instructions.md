---
applyTo: "src/**/*.spec.ts"
---

# Tests unitarios con Jest (kit SDD · NestJS 10)

- Los tests unitarios van junto al archivo que prueban: `src/**/*.spec.ts`. Nunca en `tests/` (esa carpeta es solo de Playwright).
- Cubren la lógica de negocio: services, controllers, guards, pipes, interceptors y validadores.
- `describe` con el nombre de la unidad; `it` en español con el formato "debe <resultado>" (p. ej. `it('debe rechazar un monto negativo', ...)`).
- Jest no acepta mensaje en `expect`: el mensaje va en el título del `it`.
- Un comportamiento por `it`. Sin dependencias de red, reloj ni orden entre tests.
- Usa `Test.createTestingModule` y reemplaza las dependencias con `{ provide: X, useValue: mock }`.
- La configuración de Jest es la del CLI de Nest (`jest` en `package.json`, `rootDir: src`). No la cambies para incluir `tests/`.
- Prohibido `.skip`, `.only`, `xit` o aflojar aserciones para que un test pase.
- Comando: `npm test`.
