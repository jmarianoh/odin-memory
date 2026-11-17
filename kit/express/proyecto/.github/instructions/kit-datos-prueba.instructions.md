---
applyTo: "tests/datos/**,tests/fixtures/**,tests/.env.example"
---

# Datos de prueba (kit SDD · Express 5 (JavaScript ESM))

- **Registros precargados, de solo lectura.** Los datos que usan los tests (clientes, cuentas, usuarios, productos) ya existen en el ambiente (local o QA). Ningún test los crea, modifica ni borra.
- **Referencias por funcionalidad.** `tests/datos/<###-funcionalidad>/datos.json` guarda ids, nombres de usuario, montos y otros valores no secretos de esos registros. La fixture `datos` carga el archivo de la carpeta del test (`tests/001-login/` → `tests/datos/001-login/datos.json`).
- **Por ambiente.** Si un valor cambia entre ambientes, va en `datos.<TEST_ENV>.json` (p. ej. `datos.qa.json`), que se mezcla sobre `datos.json` según la variable `TEST_ENV`.
- **Datos únicos.** Lo que el test necesita generar (textos, correos, payloads) sale de `tests/datos/fabricas/` (fixture `fabricas`) y lleva el prefijo `e2e-` para identificarlo.
- **Secretos.** Credenciales, tokens y URLs solo en `tests/.env` (no versionado). Se leen con `variableDeEntorno('NOMBRE')` de `tests/fixtures/datos.js`. Cada variable nueva se documenta, sin valor, en `tests/.env.example`.
- Cada escenario que usa datos existentes debe figurar en la sección "Datos de prueba" del `plan.md` de su funcionalidad.
