# Archivos creados y modificados en el Harness E2E

La implementación incorporó **6 archivos nuevos**, modificó **22 existentes** y no eliminó ninguno. Este inventario es un séptimo archivo nuevo de documentación.

La comparación se hizo por contenido contra `ejemplo-app-angular-feature-e2e-speckit.zip`, referencia `2410b0dd`. Se mantuvieron los pasos de Spec Kit, el código de la aplicación en `src/`, la constitución y el pipeline de GitLab. El repositorio `v2` se usó como referencia y como fuente de la plantilla Excel.

## Archivos nuevos

| Archivo | Qué aporta |
|---|---|
| [`.github/instructions/cobertura-e2e.instructions.md`](.github/instructions/cobertura-e2e.instructions.md) | Reglas para derivar casos independientes desde la historia y Figma. Incluye límites, errores, flujos condicionales, adaptación móvil y selección de pruebas de no impacto. |
| [`tests/datos/ejemplos/ppf.json`](tests/datos/ejemplos/ppf.json) | Ejemplo del catálogo del Plan de Pruebas Funcional (PPF) con un caso común y otro exclusivo de móvil. |
| [`tests/fixtures/ppf.ts`](tests/fixtures/ppf.ts) | Lee y valida el catálogo. La función `casosDe` asigna a cada test su ID, escenario, etiquetas y operaciones de no impacto. |
| [`tests/reporters/ppf.ts`](tests/reporters/ppf.ts) | Contrasta el catálogo con los tests y la tabla de estrategia del plan cuando existe. Agrupa resultados por perfil y conserva evidencias por caso e intento. |
| [`tests/reporters/excel.ts`](tests/reporters/excel.ts) | Genera los libros de diseño y ejecución. Completa las filas, ajusta filtros y agrega enlaces a evidencias. |
| [`tests/reporters/plantilla-ppf.xlsx`](tests/reporters/plantilla-ppf.xlsx) | Plantilla PPF v17.30 depurada, incorporada desde `v2/qa/plantilla-ppf.xlsx`. Conserva el formato, las fórmulas y los catálogos. |
| [`CAMBIOS-HARNESS-E2E.md`](CAMBIOS-HARNESS-E2E.md) | Este inventario de cambios. |

## Archivos modificados

### GitHub Copilot y skills existentes

| Archivo | Qué cambió |
|---|---|
| [`.github/copilot-instructions.md`](.github/copilot-instructions.md) | Establece la cobertura por condición, un test por ID automático y la ejecución en varios perfiles. |
| [`.github/instructions/playwright.instructions.md`](.github/instructions/playwright.instructions.md) | Define el formato de `ppf.json`, el uso de `casosDe`, los pasos y aserciones, los mocks y los comandos de ejecución. |
| [`.github/skills/speckit-specify/SKILL.md`](.github/skills/speckit-specify/SKILL.md) | Pide inventariar controles, reglas, estados, variantes móviles y fuentes de cada requisito. |
| [`.github/skills/speckit-visual-spec/SKILL.md`](.github/skills/speckit-visual-spec/SKILL.md) | Incorpora la revisión de nodos de Figma y diferencias entre escritorio y móvil. |
| [`.github/skills/speckit-plan/SKILL.md`](.github/skills/speckit-plan/SKILL.md) | Desglosa cada escenario en casos con ID, datos, validaciones, perfil y operaciones relevantes. |
| [`.github/skills/speckit-tasks/SKILL.md`](.github/skills/speckit-tasks/SKILL.md) | Incluye tareas para el catálogo, cada caso automático, las comprobaciones manuales justificadas y la revisión del Excel. |
| [`.github/skills/speckit-analyze/SKILL.md`](.github/skills/speckit-analyze/SKILL.md) | Busca condiciones sin caso, casos sin tarea, duplicados y omisiones de cobertura móvil o de no impacto. |
| [`.github/skills/speckit-implement/SKILL.md`](.github/skills/speckit-implement/SKILL.md) | Indica cómo generar el catálogo y los tests, ejecutar los perfiles y entregar los Excel y las evidencias. |

### Plantillas de Spec Kit

| Archivo | Qué cambió |
|---|---|
| [`.specify/templates/spec-template.md`](.specify/templates/spec-template.md) | Añade a `spec.md` una tabla de requisitos, escenarios, controles, dependencias, resultados y variantes de pantalla. |
| [`.specify/templates/plan-template.md`](.specify/templates/plan-template.md) | Añade a `plan.md` la estrategia de pruebas por ID y la sección de datos de prueba. |
| [`.specify/templates/tasks-template.md`](.specify/templates/tasks-template.md) | Alinea los ejemplos de tareas con Jest y Playwright e incluye la comprobación de resultados y evidencias. |

### Playwright, datos y ejecución

| Archivo | Qué cambió |
|---|---|
| [`package.json`](package.json) | Agrega scripts por navegador, móvil, suite completa, integración, no impacto, diseño del PPF e instalación de navegadores. Incorpora JSZip y xmldom para procesar Excel. |
| [`playwright.config.ts`](playwright.config.ts) | Configura Chromium, Firefox, WebKit, Android e iPhone emulados, con mocks e integración. Registra el reporte PPF y controla las grabaciones por ambiente. |
| [`scripts/test-playwright.js`](scripts/test-playwright.js) | Mantiene los proyectos de Chromium como selección predeterminada y permite elegir otros perfiles. |
| [`scripts/test-mac.sh`](scripts/test-mac.sh) | Agrega la instalación de Chromium, Firefox y WebKit con Node local. |
| [`scripts/test-win.sh`](scripts/test-win.sh) | Instala Firefox, WebKit y FFmpeg desde WSL con Node de Windows y transmite las variables de ejecución. |
| [`scripts/test-win.cmd`](scripts/test-win.cmd) | Agrega la instalación de Firefox, WebKit y FFmpeg desde Windows. |
| [`tests/.env.example`](tests/.env.example) | Documenta la ejecución sin interfaz gráfica y los controles de grabación, incluida la autorización de capturas y videos en QA. |
| [`tests/fixtures/api-mock.ts`](tests/fixtures/api-mock.ts) | Permite simular demoras y cortes de conexión. En integración comprueba las respuestas exitosas de las operaciones declaradas para `@no-impacto`. |
| [`tests/ejemplos/inicio.ui.spec.ts`](tests/ejemplos/inicio.ui.spec.ts) | Vincula el ejemplo al catálogo PPF y añade una prueba de orientación y desbordamiento horizontal en móvil. |

### Documentación y archivos locales

| Archivo | Qué cambió |
|---|---|
| [`README.md`](README.md#pruebas-e2e-con-playwright) | Incluye el prompt para repetir el piloto, la preparación en WSL y macOS, los comandos y la lectura de resultados. |
| [`.gitignore`](.gitignore) | Excluye de Git los Excel y las evidencias generados en `results/ppf/`. |

## Material fuera del recuento

- **Insumos del piloto aportados por el equipo.** Se conservaron sin cambios `PPF S118384 F04 FUID230 1.xlsx` y `test-generados-harness.spec.ts` en la raíz.
- **Resultados de las pruebas.** Los Excel de ejemplo y `results/ppf/demo-sintetica.zip` se generaron con datos sintéticos. El ZIP incluye los informes y evidencias de los cinco perfiles.
- **Dependencias y reportes locales.** Se excluyeron `node_modules/`, `playwright-report/` y demás salidas de ejecución.
