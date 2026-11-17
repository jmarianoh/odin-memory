---
applyTo: "src/**/*.spec.ts"
---

# Tests unitarios con Jest (kit SDD · Angular 20)

- Los tests unitarios van junto al archivo que prueban: `src/**/*.spec.ts`. Nunca en `tests/` (esa carpeta es solo de Playwright).
- Cubren la lógica de negocio: services, pipes, guards, validadores y componentes con lógica.
- `describe` con el nombre de la unidad; `it` en español con el formato "debe <resultado>" (p. ej. `it('debe rechazar un monto negativo', ...)`).
- Jest no acepta mensaje en `expect`: el mensaje va en el título del `it`.
- Un comportamiento por `it`. Sin dependencias de red, reloj ni orden entre tests.
- Componentes con `TestBed`; services que llaman HTTP con `provideHttpClientTesting` y `HttpTestingController`.
- El entorno lo prepara `setup-jest.ts` (jest-preset-angular). No importes `zone.js` en los specs.
- Prohibido `.skip`, `.only`, `xit` o aflojar aserciones para que un test pase.
- Comando: `npm test`.
