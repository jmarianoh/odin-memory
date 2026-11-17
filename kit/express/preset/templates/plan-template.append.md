
---

## Estrategia de pruebas *(obligatorio · kit de pruebas Express 5 (JavaScript ESM))*

<!--
  Lo completa /speckit-plan. Reglas del kit:
  - Las pruebas son obligatorias. El orden entre tests e implementación es el que define speckit.
  - Unitarios con Jest en src/**/*.test.js (junto al código que prueban).
  - Playwright SIEMPRE en tests/<###-funcionalidad>/: al menos un test por cada escenario ESC-* de spec.md.
  - Títulos de describe/test en español con el formato "<Actor> debe <acción>"; en Playwright, además,
    el mensaje de cada expect en español.
-->

**Unitarios (Jest)**: `npm test` · archivos `src/**/*.test.js`

**E2E (Playwright)**: API HTTP con el fixture `request` de Playwright (sin navegador) · `npm run test:e2e` · archivos `tests/<###-funcionalidad>/*.api.spec.js`

| Escenario (spec.md) | Test Playwright: archivo › título | Proyecto | Tags |
|---|---|---|---|
| ESC-US1-01 | `tests/[###-funcionalidad]/[flujo].api.spec.js` › "[Actor] debe [acción]" | api | `@spec-###` `@ESC-US1-01` |

| Lógica de negocio | Test Jest |
|---|---|
| [servicio o regla] | `src/[ruta]/[archivo].test.js` |

### Endpoints cubiertos por Playwright

| Método y ruta (contracts/) | Escenarios | Respuestas verificadas (status y cuerpo) |
|---|---|---|
| `POST /[recurso]` | ESC-US1-01, ESC-US1-02 | 201, 400 |

## Datos de prueba *(obligatorio si algún escenario usa datos existentes)*

<!--
  Los registros vienen PRECARGADOS en el ambiente (local o QA) y son de SOLO LECTURA:
  ningún test los crea, modifica ni borra. Esta tabla sirve para pedirlos a quien administra el ambiente.
  - Las referencias (ids, usuarios, montos) quedan en tests/datos/<###-funcionalidad>/datos.json.
    Si cambian por ambiente, van en datos.<TEST_ENV>.json (p. ej. datos.qa.json), que se mezcla sobre datos.json.
  - Los datos únicos que genere el test (inputs, payloads) salen de tests/datos/fabricas/ con prefijo e2e-.
  - Credenciales y URLs solo en tests/.env (no versionado; plantilla en tests/.env.example).
-->

| Escenario | Registro precargado necesario | Clave en datos.json | Ambiente |
|---|---|---|---|
| ESC-US1-01 | [p. ej. usuario activo con rol cliente] | `usuarioValido` | local / qa |
