# Kit SDD de pruebas · Jest + Playwright sobre Spec Kit

Kit para que el flujo de Spec Kit (`/speckit-specify → plan → tasks → implement`) **siempre genere y ejecute pruebas** en los repos template de **Angular 20**, **Express 5 (ESM)** y **NestJS 10**.

- **Tests obligatorios.** El preset anula el "Tests are OPTIONAL" del núcleo. El TDD de Spec Kit se respeta tal cual.
- **Jest** junto al código: `src/**/*.spec.ts` (Angular, Nest) o `src/**/*.test.js` (Express).
- **Playwright siempre en `tests/`**, con al menos un test por escenario `ESC-USn-nn` de `spec.md` y los tags `@spec-###` y `@ESC-USn-nn`.
- **Tests en español**: "Usuario debe hacer login". En Playwright, el mensaje de cada `expect` también va en español.
- **Datos de prueba** precargados en el ambiente (solo lectura), referenciados en `tests/datos/`, más fábricas de datos únicos con el prefijo `e2e-`.
- **Constitution**: no se reemplaza. Se le anexa la sección `## Pruebas`.

## Cómo se aplica a un template

La forma prevista es **manual, con Copilot**:

1. Abre en VS Code un workspace multi-root con **este repo** y **el repo template**.
2. Pide a Copilot: *"Implementa el kit en `<template>` según AGENTS.md"*.
3. El agente sigue [`AGENTS.md`](../AGENTS.md):
   - **Evalúa** el template y escribe `kit-evaluacion.md`. Luego **se detiene a esperar tu OK**.
   - **Implementa** con `instalar.sh`.
   - **Verifica** el preset, la constitution, los unitarios y los E2E de los ejemplos del template, y escribe `kit-verificacion.md`.

También se puede usar el script directamente:

```bash
bash kit/instalar.sh <angular|express|nest> <ruta-del-template> --dry-run   # ver qué haría
bash kit/instalar.sh <angular|express|nest> <ruta-del-template>             # instalar
bash kit/instalar.sh <angular|express|nest> <ruta-del-template> --force     # sobrescribir archivos del kit existentes
```

El script se puede ejecutar varias veces: reinstala el preset y reemplaza los bloques `kit-pruebas`. Los archivos que ya existen y son distintos no se tocan, salvo con `--force`.

Requisitos: `git`, Node 24, `npm` y el CLI de Spec Kit (`specify` ≥ 1.0) en el PATH.

## Estructura

```
kit/
├── instalar.sh                       instalador (bash; funciona en macOS y Linux)
├── lib/kit.mjs                       utilidades del instalador (JSON/JSONC y bloques con marcadores)
└── <angular|express|nest>/
    ├── preset/                       preset de Spec Kit "sdd-<stack>"
    │   ├── preset.yml
    │   ├── templates/                spec (reemplazo en español), plan y tasks (append)
    │   └── commands/                 append a specify, plan, tasks, implement, analyze, bug.fix y bug.test
    ├── constitucion-pruebas.md       sección "## Pruebas" que se anexa a la constitution
    ├── copilot-instructions-pruebas.md   bloque que se anexa a .github/copilot-instructions.md
    ├── proyecto/                     archivos que se copian a la raíz del template
    ├── scripts.json                  scripts npm que fija el instalador
    └── dependencias.txt              devDependencies que agrega (+) o quita (-)
```

Cada stack es **autónomo**: su preset y sus archivos no dependen de los otros. Los textos comunes están repetidos a propósito. Si cambias una regla que aplica a los tres stacks, cámbiala en los tres.

## Qué agrega el preset a Spec Kit

| Comando o plantilla | Qué agrega |
|---|---|
| `spec-template` (reemplazo) | Plantilla en español con un ID `ESC-USn-nn` por escenario de aceptación. Mantiene las secciones que esperan `specify` y `clarify` |
| `plan-template` (append) | Secciones **Estrategia de pruebas** (escenario → test Playwright; lógica → test Jest) y **Datos de prueba** (registros precargados por escenario) |
| `tasks-template` (append) | Tests obligatorios por historia (datos, Playwright por escenario, Jest) y fase final de ejecución de la suite completa |
| `/speckit-specify` | Idioma español, IDs `ESC-*` y escenarios verificables desde la UI o el API |
| `/speckit-plan` | Testing del stack, estrategia de pruebas, datos de prueba y `contracts/` |
| `/speckit-tasks` | Anula "Tests are OPTIONAL", exige cobertura de cada `ESC-*` y usa las rutas del kit. No genera tareas de "contract test" |
| `/speckit-implement` | Comandos del stack, verde para cerrar, prohibido debilitar tests, tests en español, tags y reglas de datos |
| `/speckit-analyze` | Cobertura `ESC-*` → Playwright e historias → Jest |
| `/speckit-bug-fix` y `/speckit-bug-test` | Test de regresión (Jest, más Playwright en `tests/bugs/` si se ve desde fuera) y ejecución de ambas suites |

El núcleo de Spec Kit (`.specify/templates/` y `.github/skills/speckit-*`) no se edita: el preset compone sus reglas encima. Para ver el resultado: `specify preset resolve tasks-template`.

## Convención de `tests/`

```
tests/
├── <###-funcionalidad>/      tests Playwright de la funcionalidad (*.ui.spec.ts | *.api.spec.ts | *.api.spec.js)
├── ejemplos/                 tests de los ejemplos que trae el template (tag @ejemplo)
├── bugs/                     tests de regresión de /speckit-bug-fix (tag @bug-<slug>)
├── datos/
│   ├── <###-funcionalidad>/
│   │   ├── datos.json        referencias a registros precargados (ids, usuarios, montos)
│   │   ├── datos.qa.json     opcional: valores distintos por ambiente (según TEST_ENV)
│   │   └── mocks/*.json      solo Angular: respuestas del proyecto ui-mock
│   ├── ejemplos/
│   └── fabricas/             generadores de datos únicos (faker, locale es, prefijo e2e-)
├── fixtures/
│   ├── datos.(ts|js)         fixtures `datos` y `fabricas`, y la función variableDeEntorno()
│   └── api-mock.ts           solo Angular: fixture `apiMock` y opción `modoApi`
└── .env.example              plantilla de tests/.env (no versionado)
```

- La fixture `datos` carga `tests/datos/<carpeta>/datos.json`, donde `<carpeta>` es la primera carpeta del test: `tests/001-login/login.ui.spec.ts` → `tests/datos/001-login/`.
- Los registros precargados son de **solo lectura**: ningún test los crea, modifica ni borra.
- Las credenciales y URLs van solo en `tests/.env` y se leen con `variableDeEntorno('NOMBRE')`.

## Comandos en el template

| Stack | Unitarios | E2E |
|---|---|---|
| Angular | `npm test` (Jest) | `npm run test:e2e` (`ui-mock` y, con `API_URL`, `ui-integracion`) · `test:e2e:mock` · `test:e2e:int` |
| Express | `npm test` (Jest ESM con `--experimental-vm-modules`) | `npm run test:e2e` (proyecto `api`) |
| Nest | `npm test` (Jest del CLI de Nest) | `npm run test:e2e` (proyecto `api`; reemplaza al `test:e2e` de Jest) |

Si `BASE_URL` es local, Playwright levanta la app con su script `start` y reutiliza la que ya esté corriendo.

## Mantenimiento

- **Cambiar una regla del flujo:** edita los `.append.md` de `kit/<stack>/preset/` y reinstala el kit en el template. El preset se reinstala solo.
- **Subir de versión Spec Kit:** como el preset solo compone sobre el núcleo, basta con reinstalar el kit después de actualizar. Revisa que `/speckit-tasks` y `/speckit-implement` sigan teniendo los textos que el preset anula ("Tests are OPTIONAL").
- **Subir de versión Angular:** `jest-preset-angular@15` soporta Angular 18 a 20. Para Angular 21 o superior hay que subirlo (ver `dependencias.txt`).
- **Skill `playwright-cli`:** la fuente es `.agents/skills/playwright-cli/` en la raíz de este repo. El instalador la copia a `.github/skills/` del template.
