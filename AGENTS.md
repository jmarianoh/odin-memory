# AGENTS.md · Implementar el kit SDD de pruebas en un repo template

Este archivo guía al agente (GitHub Copilot) que aplica el kit de [`kit/`](kit/) a un repo template de **Angular 20**, **Express 5 (ESM)** o **NestJS 10**.

Se trabaja en un **workspace multi-root de VS Code** con dos carpetas: este repo (el kit) y el repo template. El usuario lo pide así: *"Implementa el kit en `<template>` según AGENTS.md"*. Si este archivo no se cargó solo, el usuario lo referencia con `#file:AGENTS.md`.

El trabajo tiene tres fases y un **ALTO obligatorio** al terminar la primera:

1. **Evaluación** (solo lectura) → `kit-evaluacion.md` → **ALTO: esperar el OK del usuario**.
2. **Implementación** con `kit/instalar.sh`.
3. **Verificación** → `kit-verificacion.md`.

Todo lo que escribas (informes, tests, mensajes) va en **español**. Los identificadores de código van en inglés.

---

## 1. Qué es el kit

El kit hace que el flujo de Spec Kit (`/speckit-specify → plan → tasks → implement`) **siempre genere y ejecute pruebas** en el template. Para eso usa un preset de Spec Kit por stack, que solo **agrega** reglas al núcleo y no lo modifica.

| Tema | Regla del kit |
|---|---|
| Spec Kit | Integración **copilot** (skills en `.github/skills/`), extensión `bug` y preset `sdd-angular`, `sdd-express` o `sdd-nest`. |
| TDD | **Se respeta el de Spec Kit.** El kit no cambia el orden entre tests e implementación. |
| Tests obligatorios | El preset anula el "Tests are OPTIONAL" del núcleo: cada historia lleva tests. |
| Unitarios | **Jest junto al código**: `src/**/*.spec.ts` (Angular, Nest) o `src/**/*.test.js` (Express). |
| E2E | **Playwright siempre en `tests/`**. Angular: UI en Chromium, con los proyectos `ui-mock` y `ui-integracion` (este último solo con `API_URL`). Express y Nest: API con el fixture `request`. |
| Trazabilidad | Cada escenario de `spec.md` tiene un ID `ESC-USn-nn` y al menos un test Playwright con los tags `@spec-###` y `@ESC-USn-nn`. |
| Idioma de los tests | `describe` y `test`/`it` en español, con el formato "<Actor> debe <acción>" (ej.: `test('Usuario debe hacer login', ...)`). En Playwright, el mensaje de cada `expect` también va en español. |
| Datos de prueba | Registros **precargados en el ambiente, de solo lectura**. Sus referencias van en `tests/datos/<carpeta>/datos.json` (fixture `datos`), los datos únicos salen de `tests/datos/fabricas/` (fixture `fabricas`, prefijo `e2e-`) y las credenciales solo en `tests/.env`. |
| Constitution | **Ya existe**. El kit solo le **anexa** la sección `## Pruebas` entre `<!-- kit-pruebas:inicio -->` y `<!-- kit-pruebas:fin -->`. |
| Pruebas de contrato | **No** forman parte del kit. |
| Versiones | Angular 20, NestJS 10, Express 5 (ESM), Node 24. |

### Qué hace `kit/instalar.sh <stack> <ruta-template> [--dry-run] [--force]`

1. **Valida** que existan `git`, `node`, `npm`, `npx` y `specify`, que el destino sea un repo git con `package.json` y que el stack detectado coincida (por `angular.json`, `@nestjs/core` o `express`).
2. **Spec Kit:** si falta `.specify/`, ejecuta `specify init --here --integration copilot --script sh`. Si falta la extensión `bug`, la instala.
3. **Preset:** lo reinstala (`specify preset remove` + `specify preset add --dev kit/<stack>/preset`). Avisa si hay otros presets.
4. **Constitution:** inserta o reemplaza el bloque `kit-pruebas` en `.specify/memory/constitution.md`, antes de `## Governance`, o al final si ese encabezado no existe.
5. **Archivos:** copia `kit/<stack>/proyecto/` a la raíz del template, **sin pisar archivos distintos** salvo con `--force`.
   - También anexa el bloque `kit-pruebas` a `.github/copilot-instructions.md`.
   - Copia la skill `playwright-cli` a `.github/skills/`.
   - Agrega a `.gitignore` las rutas de Playwright y `tests/.env`.
6. **package.json:** fija los scripts de `kit/<stack>/scripts.json` e instala o quita las dependencias de `kit/<stack>/dependencias.txt`. En Angular, además, instala Chromium.
7. **Ajustes por stack:**
   - Angular: `tsconfig.spec.json` para Jest y quitar el target `test` de Karma en `angular.json`.
   - Nest: excluir `tests/` del build en `tsconfig.build.json`.
8. Con `--dry-run` solo muestra lo que haría.

---

## 2. Antes de empezar

- Identifica la **ruta absoluta** del repo template y su **stack** (`angular`, `express` o `nest`).
- Identifica la ruta absoluta de este repo. El script es `<ruta-kit>/kit/instalar.sh`.
- No modifiques nada de este repo (el kit). Si encuentras un error del kit, anótalo en el informe.

---

## 3. Fase 1 · Evaluación (solo lectura)

**No modifiques nada en esta fase.** Solo lee archivos y ejecuta comandos que no cambian el repo.

### 3.1 Comandos de base

```bash
cd <ruta-template>
git status --short
node --version && npm --version && specify --version
cat package.json
ls -a; ls tests test e2e 2>/dev/null
specify preset list 2>/dev/null
bash <ruta-kit>/kit/instalar.sh <stack> <ruta-template> --dry-run
```

La salida del `--dry-run` muestra exactamente qué se crearía, qué se omitiría porque ya existe y los avisos.

### 3.2 Lista de revisión

| # | Revisar | Cómo | Riesgo si falla |
|---|---|---|---|
| 1 | Versión del stack | `package.json`: `@angular/core` 20.x, `@nestjs/core` 10.x o `express` 5.x | Configs o versiones de Jest incompatibles |
| 2 | Node | `node --version` (objetivo 24) | `process.loadEnvFile` o Jest ESM fallan con Node antiguo |
| 3 | Tipo de módulo | `"type"` en `package.json`. **Express** debe ser `"module"`. **Angular y Nest** no deben serlo (sus configs del kit son CommonJS) | Jest o Playwright no cargan su config |
| 4 | Runner de tests actual | devDependencies (karma, jasmine, mocha, vitest, jest), `angular.json` → `architect.test.builder`, config de Jest en `package.json` | Tests existentes que habrá que migrar |
| 5 | Specs existentes | `find src -name "*.spec.ts" -o -name "*.test.js"` y uso de APIs de jasmine (`grep -rn "jasmine\.\|\.and\.returnValue\|\.and\.callFake" src`) | Fallan al pasar a Jest (ver §7) |
| 6 | Carpetas de tests | ¿Existen `tests/`, `test/` o `e2e/`? ¿Qué contienen? | Choque con `testDir: './tests'` o tests huérfanos |
| 7 | Cypress o Protractor | `cypress.config.*`, `protractor.conf.js` | Doble herramienta de E2E |
| 8 | Spec Kit | `.specify/` existe, `init-options.json` (versión, `"integration": "copilot"`), `.specify/extensions/bug/`, `specify preset list` | Presets que compiten por las mismas plantillas (p. ej. `sdd-gerencia`) |
| 9 | Constitution | `.specify/memory/constitution.md`: ¿está rellena (sin `[PROJECT_NAME]`)? ¿Tiene `## Governance`? ¿Ya tiene los marcadores `kit-pruebas`? | El bloque queda al final o sobre una plantilla vacía |
| 10 | Archivos que tocaría el kit | `.github/copilot-instructions.md`, `.github/instructions/kit-*.instructions.md`, `.github/skills/playwright-cli/`, `playwright.config.*`, `jest.config.js`, `setup-jest.ts`, `tests/fixtures/`, `tests/datos/` | Archivos propios que no se copiarían sin `--force` |
| 11 | Scripts npm | `start`, `test` y `test:e2e` actuales, y qué valor les pondrá el kit (ver el `--dry-run`) | Se pierde un script que alguien usa |
| 12 | Arranque local | ¿`npm run start` (o `npm start` en Express) levanta sin base de datos ni servicios externos? ¿En qué puerto (4200 o 3000)? | El `webServer` de Playwright no arranca y los E2E no corren |
| 13 | Ejemplos del template | Angular: rutas en `app.routes.ts`, componentes y services. Express: rutas y handlers. Nest: controllers y services | Define qué unitarios y E2E se crearán en la Fase 3 |
| 14 | Llamadas HTTP de la APP (solo Angular) | Cómo resuelve la URL del API (environment o `proxy.conf.json`) | Los mocks de `ui-mock` no interceptan, o `ui-integracion` no apunta al API |
| 15 | Zone.js (solo Angular) | `zone.js` en `polyfills` de `angular.json` o `provideZonelessChangeDetection` | Hay que cambiar `setup-jest.ts` a zoneless |
| 16 | Build de Nest (solo Nest) | `tsconfig.build.json` y `nest-cli.json` | Archivos de `tests/` terminan en `dist/` |
| 17 | CI | `.gitlab-ci.yml` o `.github/workflows/`: ¿ejecutan `ng test`, `npm test` o `test:e2e`? | El pipeline se rompe al cambiar de runner |
| 18 | Datos y credenciales | ¿Hay un ambiente con datos precargados? ¿Qué variables necesitaría `tests/.env`? | E2E sin datos o sin credenciales |
| 19 | Red o proxy | ¿Funciona `npm view jest version`? En Angular, ¿se puede descargar Chromium? | La instalación de dependencias falla |

### 3.3 Informe `kit-evaluacion.md` (en la raíz del template)

Clasifica cada hallazgo con una severidad:
- **Bloqueante**: impide instalar el kit o dejar los tests en verde.
- **Alto**: requiere una mitigación antes o durante la Fase 2.
- **Medio**: conviene resolverlo, pero no impide avanzar.
- **Bajo**: solo informativo.

```markdown
# Evaluación del kit SDD de pruebas · <nombre del template>

**Stack**: <angular | express | nest> · **Ruta**: <ruta> · **Fecha**: <fecha>

## Resumen
<3 a 5 líneas: estado del template y recomendación>

## Hallazgos
| # | Severidad | Hallazgo | Impacto | Mitigación propuesta |
|---|---|---|---|---|

## Cambios que hará instalar.sh
<archivos que crea, omite o modifica; scripts npm (antes → después); dependencias que agrega o quita; avisos del --dry-run>

## Ejemplos del template detectados
| Ejemplo | Tipo (pantalla / endpoint / service) | ¿Tiene test unitario? | Unitario que se creará | E2E que se creará |
|---|---|---|---|---|

## Decisiones que necesito del usuario
- <p. ej. "¿Uso --force para reemplazar playwright.config.ts existente?">

## Recomendación
<Proceder | Proceder con mitigaciones | No proceder> y por qué.
```

### 3.4 ALTO

**Detente aquí.** Muestra al usuario un resumen corto (hallazgos bloqueantes y altos, y decisiones pendientes) y pide un OK explícito para pasar a la Fase 2. No continúes hasta recibirlo.

---

## 4. Fase 2 · Implementación (solo con el OK del usuario)

1. Ejecuta:
   ```bash
   bash <ruta-kit>/kit/instalar.sh <stack> <ruta-template>
   ```
   Agrega `--force` solo si el usuario lo aprobó.
2. Si el script termina con `ERROR`, **detente** y reporta la salida.
3. Aplica en el template las mitigaciones que el usuario aprobó. Por ejemplo: `setup-jest.ts` zoneless, migrar la sintaxis de jasmine, o ajustar `BASE_URL` en `tests/.env.example` si el puerto es otro.
4. Crea `tests/.env` a partir de `tests/.env.example` con los valores locales. `tests/.env` **no se versiona**.
5. No hagas commits salvo que el usuario lo pida.

---

## 5. Fase 3 · Verificación

### 5.1 Preset y Spec Kit

```bash
specify preset list                        # debe listar sdd-<stack>
specify preset resolve tasks-template      # debe resolver con el preset sdd-<stack>
specify preset resolve spec-template       # debe resolver a la plantilla en español del preset
grep -c "Reglas del kit para tasks" .github/skills/speckit-tasks/SKILL.md          # ≥ 1
grep -c "Reglas del kit para implement" .github/skills/speckit-implement/SKILL.md  # ≥ 1
grep -c "Reglas del kit para bug-fix" .github/skills/speckit-bug-fix/SKILL.md      # ≥ 1
grep -c "Follow TDD approach" .github/skills/speckit-implement/SKILL.md            # ≥ 1: el núcleo sigue intacto
```

### 5.2 Constitution

```bash
grep -c "kit-pruebas:inicio" .specify/memory/constitution.md   # exactamente 1
git diff .specify/memory/constitution.md                       # solo agrega el bloque; el resto queda igual
```

### 5.3 Tests unitarios (Jest)

1. **Inventario.** Lista el código de ejemplo del template con lógica propia:
   - Angular: componentes, services, pipes, guards e interceptors en `src/app/`.
   - Nest: controllers, services, guards, pipes e interceptors en `src/`.
   - Express: rutas, handlers, servicios, middlewares y utilidades en `src/`.
2. **Revisa cada unidad.** Si ya tiene test, debe correr con Jest. Si no tiene, **créalo** junto al archivo:
   - Angular y Nest: `<archivo>.spec.ts`.
   - Express: `<archivo>.test.js`, importando `jest` desde `@jest/globals` y mockeando con `jest.unstable_mockModule`.
   - El `describe` lleva el nombre de la unidad y cada `it` va en español: `it('debe ...')`.
3. **Specs heredadas de jasmine:** migra solo la sintaxis (tabla en §7). No cambies qué se verifica.
4. **Ejecuta `npm test`** hasta que quede en verde.
5. Si un test revela un error en el código de ejemplo, **no lo corrijas en silencio** ni debilites el test. Detente, explica el caso y pregunta si se corrige el código.

### 5.4 Tests E2E de los ejemplos (Playwright)

1. **Inventario de ejemplos:**
   - Angular: pantallas (rutas de `app.routes.ts`).
   - Express y Nest: endpoints (rutas y controllers).
2. **Por cada ejemplo, un test** en `tests/ejemplos/`:
   - Angular: `tests/ejemplos/<pantalla>.ui.spec.ts`, importando `test` y `expect` desde `../fixtures/api-mock`.
     - Si la pantalla llama a un API, crea sus mocks en `tests/datos/ejemplos/mocks/<nombre>.json` y regístralos con `await apiMock.usar('<nombre>')`.
     - Usa la skill `playwright-cli` para abrir la pantalla y obtener los locators. Prefiere `getByRole`, `getByLabel` y `getByText`.
   - Nest: `tests/ejemplos/<recurso>.api.spec.ts`, importando desde `../fixtures/datos`.
   - Express: `tests/ejemplos/<recurso>.api.spec.js`, importando desde `../fixtures/datos.js`.
   - Título en español ("Usuario debe ver el listado de productos", "Consumidor debe obtener el detalle del producto"), tag `@ejemplo` y mensaje en español en cada `expect`.
   - Los valores que necesite el test (rutas, ids) van en `tests/datos/ejemplos/datos.json` y se leen con la fixture `datos`.
3. **Ejemplo base** del kit (`inicio.ui.spec.ts` o `salud.api.spec.*`): mantenlo o ajústalo a la ruta real del template.
4. **Ejecuta `npm run test:e2e`** hasta que quede en verde.
   - En Angular, el proyecto `ui-integracion` se omite si `API_URL` no está definida. Eso es lo esperado.
   - El reporte queda en `playwright-report/index.html`.
5. Si el `webServer` no logra levantar la app (por ejemplo, porque necesita una base de datos), **detente y repórtalo**. No desactives el test.

### 5.5 Informe `kit-verificacion.md` (en la raíz del template)

```markdown
# Verificación del kit SDD de pruebas · <nombre del template>

**Stack**: <stack> · **Fecha**: <fecha> · **Resultado**: <OK | OK con pendientes | Falla>

## Preset y Spec Kit
| Verificación | Comando | Resultado |
|---|---|---|

## Constitution
<resultado del grep y del git diff>

## Tests unitarios (Jest)
- Comando: `npm test` → <N pasados / N fallidos>
| Unidad | Test | Estado (existente / migrado / creado) |
|---|---|---|

## Tests E2E (Playwright)
- Comando: `npm run test:e2e` → <N pasados / N fallidos / N omitidos>
- Reporte: `playwright-report/index.html`
| Ejemplo | Test (archivo › título) | Estado |
|---|---|---|

## Cambios hechos fuera de instalar.sh
<mitigaciones aplicadas, con archivos>

## Errores del kit encontrados
<qué falló en kit/ y cómo se resolvió en el template; o "ninguno">

## Pendientes
<lo que quedó abierto y quién lo resuelve>
```

---

## 6. Reglas para el agente

- **ALTO después de la Fase 1.** No modifiques nada sin el OK del usuario.
- **No debilites tests.** Prohibido borrar, saltar (`.skip`, `.only`, `xit`, `test.fixme`), comentar o aflojar aserciones para que algo pase.
- **No corrijas en silencio el código de ejemplo** del template: los errores que revelen los tests se reportan.
- **No edites `kit/`** desde la sesión del template. Los errores del kit se anotan en `kit-verificacion.md`.
- **Respeta el TDD de Spec Kit.** No cambies las skills del núcleo (`.github/skills/speckit-*`) a mano: el preset las regenera.
- **Sin secretos** en el repo: credenciales y URLs solo en `tests/.env`.
- **Sin commits** salvo que el usuario los pida.
- **Español** en los informes, en los títulos de los tests y en los mensajes de `expect`.

---

## 7. Problemas conocidos

| Síntoma | Causa probable | Qué hacer en el template |
|---|---|---|
| Angular: `TS5095`, `TS5110` o `TS1286` al correr Jest | `tsconfig.spec.json` heredó `module: preserve`, `moduleResolution: bundler` o `verbatimModuleSyntax` | `instalar.sh` ya fija `module: CommonJS`, `moduleResolution: node10` y `verbatimModuleSyntax: false`. Revisa que no lo pise un `extends` |
| Angular: `NG0908` o errores de Zone.js en Jest | La app es zoneless | En `setup-jest.ts`, usa `setupZonelessTestEnv` (el comentario del archivo lo indica) |
| Angular: peer `@angular/platform-browser-dynamic` faltante | `jest-preset-angular@15` lo pide como peer | `npm i -D @angular/platform-browser-dynamic@<versión de @angular/core>` |
| Angular: `ng test` falla | El target de Karma se quitó de `angular.json` | Usa `npm test` (Jest). Actualiza la CI si llamaba a `ng test` |
| Angular: `apiMock` no intercepta | El `url` del mock no calza con la URL real | Ajusta el patrón (`**/api/...`) según el environment o proxy de la app |
| Express: `Cannot use import statement outside a module` en Jest | Jest se ejecutó sin `--experimental-vm-modules` o falta `"type": "module"` | Usa `npm test` y revisa `package.json` |
| Express: `jest is not defined` | En ESM, `jest` no es global | `import { jest } from '@jest/globals'` |
| Nest: aparece `tests/` en `dist/` | `tsconfig.build.json` no la excluye | Agrega `"tests"` a `exclude` (`instalar.sh` lo hace si el archivo existe) |
| Playwright: timeout del `webServer` | La app no levanta o usa otro puerto | Ajusta `BASE_URL` en `tests/.env` o el script `start`. Si necesita servicios externos, es un bloqueante |
| Playwright: `Executable doesn't exist` | Falta Chromium (Angular) | `npx playwright install chromium` |
| Playwright: `No tests found` con `test:e2e:int` | Falta `API_URL` | Defínela en `tests/.env` o usa `test:e2e:mock` |
| Jest toma archivos de `tests/` | Config de Jest sin `roots` o `rootDir` en `src` | Angular y Express: `roots: ['<rootDir>/src']` en `jest.config.js`. Nest: `rootDir: "src"` en `package.json` |

### Equivalencias jasmine → Jest

| Jasmine | Jest |
|---|---|
| `jasmine.createSpy('x')` | `jest.fn()` |
| `jasmine.createSpyObj('S', ['a', 'b'])` | `{ a: jest.fn(), b: jest.fn() }` |
| `spyOn(obj, 'm').and.returnValue(v)` | `jest.spyOn(obj, 'm').mockReturnValue(v)` |
| `spyOn(obj, 'm').and.callFake(fn)` | `jest.spyOn(obj, 'm').mockImplementation(fn)` |
| `spyOn(obj, 'm').and.callThrough()` | `jest.spyOn(obj, 'm')` |
| `jasmine.any(X)` / `jasmine.objectContaining(o)` | `expect.any(X)` / `expect.objectContaining(o)` |
| `toHaveBeenCalledOnceWith(...)` | `toHaveBeenCalledTimes(1)` y `toHaveBeenCalledWith(...)` |
| `spy.calls.mostRecent().args` | `spy.mock.lastCall` |
| `toBeTrue()` / `toBeFalse()` | `toBe(true)` / `toBe(false)` |
