
---

## Estrategia de pruebas *(obligatorio · kit de pruebas Angular 20)*

<!--
  Lo completa /speckit-plan. Reglas del kit:
  - Las pruebas son obligatorias. El orden entre tests e implementación es el que define speckit.
  - Unitarios con Jest en src/**/*.spec.ts (junto al código que prueban).
  - Playwright SIEMPRE en tests/<###-funcionalidad>/: al menos un test por cada escenario ESC-* de spec.md.
  - Títulos de describe/test en español con el formato "<Actor> debe <acción>"; en Playwright, además,
    el mensaje de cada expect en español.
-->

**Unitarios (Jest)**: `npm test` · archivos `src/**/*.spec.ts`

**E2E (Playwright)**: UI en navegador (Chromium) · `npm run test:e2e` · archivos `tests/<###-funcionalidad>/*.ui.spec.ts`

| Escenario (spec.md) | Test Playwright: archivo › título | Proyecto | Tags |
|---|---|---|---|
| ESC-US1-01 | `tests/[###-funcionalidad]/[flujo].ui.spec.ts` › "[Actor] debe [acción]" | ui-mock | `@spec-###` `@ESC-US1-01` |

| Lógica de negocio | Test Jest |
|---|---|
| [service o regla] | `src/app/[ruta]/[archivo].spec.ts` |

### Mocks de `ui-mock`

| Endpoint (contracts/) | Respuesta simulada | Archivo |
|---|---|---|
| `POST /api/[recurso]` | 200 con [caso] | `tests/datos/[###-funcionalidad]/mocks/[nombre].json` |

`ui-integracion` corre los mismos escenarios contra el API real, solo si `API_URL` está definida en `tests/.env`.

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
