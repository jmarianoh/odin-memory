# Instrucciones para el uso de la plantilla Angular

1. Clonar Repositorio ejemplo-app-angular:
    ```bash
    git clone https://gitlab.banco.bestado.cl/Framework/ejemplo-app-angular.git
    ```

3. Copiar contenido del template de ejemplo-app-angular, a tu nuevo repositorio utilizando el comando en la terminal wsl: 
    ```bash
    rsync -avr --progress ejemplo-app-angular/. CarpetaDestino/ --exclude README.md --exclude .gitlab-ci.yml --exclude .git
    ```
4. Desde la carpeta del nuevo proyecto, ejecutar el shell initConfig.sh para establecer el nombre del projecto en la plantilla (Debe ser el mismo nombre que el del repositorio git), utilizar el comando en la terminal wsl:
    ```bash
    ./initConfig.sh
    ```
5. Instalar las dependencias utilizando node 18 y el comando en la terminal wsl:
    ```bash
    npm install
    ```


# Instrucciones para trabajar local (primer método)

1. En el explorador que se va a usar, presionar inspeccionar codigo.

2. Ir a la opcion almacenamiento en Firefox o aplicacion en Chrome.

3. En esta opcion, buscar e ingresar a sesesion storage.

4. Crear nueva propiedad llamada token.

5. Para el valor del token, necesitamos ingresar el token que vayamos a utilizar pero codificado en BASE64.

# Instrucciones para trabajar local (segundo método)

1. En el app.component, en el ngOninit, colocar el codigo 
```js
        this._parentInteractorService.setEnvironment(environment);
		if (environment.production) this._parentInteractorService.startRefreshing();
        /* Agregar este fragmento */
		else sessionStorage.setItem('token', 'tu token').
```

# Instrucciones para trabajar local con servidor dinamico de Stubby
Refierase a la documentación [Guía de desarrollo con mocks dinámicos (Stubby)](./STUBS-README.md) para mas detalles.

# Scripts en el archivo package.json

El archivo `package.json` es utilizado en proyectos Node.js para definir información sobre el proyecto y sus dependencias, incluyendo scripts personalizados que pueden ser ejecutados desde la línea de comandos. Aquí se describen algunos de los scripts comunes en el archivo `package.json`.

## Ejecutar un script

Para ejecutar un script definido en el archivo `package.json`, utiliza el comando `npm run` seguido del nombre del script. Por ejemplo:

```bash
npm run mi-script
```
## pre-install

el script `pre-install` se ejecutará antes de que las dependencias se instalen y verificara la version de node utilizada , para ejecutarlo, utiliza el comando:

```bash
npm run pre-install
```

## ng

el script `ng` se utiliza para ejecutar comandos relacionados con Angular CLI, para ejecutarlo, utiliza el comando:

```bash
npm run ng
```
## analyze

el script `analyze` utiliza la herramienta "webpack-bundle-analyzer" para analizar el paquete de distribución de la aplicación Angular, para ejecutarlo, utiliza el comando:

```bash
npm run analyze
```

## build

el script `build` se utiliza para compilar la aplicación Angular y agregar una ruta base al proyecto, para ejecutarlo, utiliza el comando:

```bash
npm run build
```

## buid:stats

el script `build:stats` es similar a build, pero también genera un archivo de estadísticas JSON, para ejecutarlo, utiliza el comando:

```bash
npm run build:stats
```

## coverage

el script `coverage` se utiliza para ejecutar pruebas con Jest y generar un informe de cobertura, para ejecutarlo, utiliza el comando:

```bash
npm run coverage
```

## compodoc

el script `compodoc` se utiliza para generar documentación de código utilizando Compodoc, para ejecutarlo, utiliza el comando:

```bash
npm run compodoc
```

## lint

el script `lint` se utiliza para ejecutar un análisis de estilo y calidad de código utilizando Angular CLI, para ejecutarlo, utiliza el comando:

```bash
npm run lint
```

## dev

el script `dev` se utiliza para iniciar un servidor de desarrollo de Angular con soporte para proxy, para ejecutarlo, utiliza el comando:

```bash
npm run dev
```

## format

el script `format` se utiliza para formatear archivos de código fuente con Prettier, para ejecutarlo, utiliza el comando:

```bash
npm run format
```

## lint-staged

el script `lint-staged` se utiliza para ejecutar análisis de estilo y calidad de código en archivos modificados en el entorno de preparación del Git, para ejecutarlo, utiliza el comando:

```bash
npm run lint-staged
```

## lint-format

el script `lint-format` combina la ejecución de los scripts `format` y `lint` en un solo comando. Primero, formatea los archivos de código fuente con Prettier y luego ejecuta un análisis de estilo y calidad de código con Angular CLI, para ejecutarlo, utiliza el comando:

```bash
npm run lint-format
```

## local:stubby

el script `local:stubby` se utiliza para iniciar un servidor de desarrollo de Angular con soporte para un archivo de configuración de proxy, para ejecutarlo, utiliza el comando:

```bash
npm run local:stubby
```

## start

el script `start`  se utiliza para iniciar un servidor Node.js, para ejecutarlo, utiliza el comando:

```bash
npm run start
```

## stats

el script `stats` se utiliza para generar estadísticas de los archivos generados por Webpack, para ejecutarlo, utiliza el comando:

```bash
npm run stats
```

## stubs

el script `stubs` se utiliza para iniciar un servidor Stubby con configuración específica, para ejecutarlo, utiliza el comando:

```bash
npm run stubs
```

## stubby

el script `stubby` combina la ejecución de los scripts `local:stubby` y `stubs` en un solo comando utilizando la herramienta "concurrently", para ejecutarlo, utiliza el comando:

```bash
npm run stubby
```

## test

el script `test` se utiliza para ejecutar pruebas con Jest y generar un informe de cobertura, para ejecutarlo, utiliza el comando:

```bash
npm run test
```

## Pruebas E2E con Playwright

### Repetir el piloto en Copilot

Abre el proyecto en VS Code y usa Copilot en modo agente. Comienza con el siguiente prompt, reemplazando los dos enlaces. Si Copilot carece de acceso a Jira o Figma, adjunta la historia con sus criterios y exportaciones de las pantallas y estados relevantes.

```text
/speckit-specify Trabaja sobre la historia <URL o texto> y el diseño <URL de Figma o capturas>.
Lee ambos insumos y avísame si falta acceso. Sigue el Harness de este repositorio.
Genera la especificación y su inventario de reglas, controles, dependencias,
mensajes y variantes de escritorio y móvil. Indica qué fuente respalda cada regla.
Usa la historia y Figma como fuentes funcionales. Mantén fuera del análisis
el Excel y las pruebas anteriores hasta completar la primera generación.
En las fases habituales de Spec Kit, conserva una condición por caso, incluye
límites, negativos, transiciones y responsive, y selecciona recorridos de no impacto.
Consulta las incógnitas, datos y mocks necesarios. Respeta las aprobaciones del proyecto.
Quiero recibir las pruebas Playwright, el Excel del diseño, los Excel de ejecución
con evidencias y un resumen de cobertura y brechas por condición y perfil.
```

Después de revisar la especificación y el diseño visual, continúa con `/speckit-plan`. Revisa el plan técnico, incluidos sus casos, y sigue con `/speckit-tasks` y `/speckit-implement`. Puedes usar `/speckit-analyze` para contrastar las tareas antes de implementar. Se mantiene el flujo del template.

Copilot registra las condiciones en `plan.md` y durante la implementación genera `tests/datos/<funcionalidad>/ppf.json` y `tests/<funcionalidad>/*.ui.spec.ts`. Consulta las [reglas de cobertura](.github/instructions/cobertura-e2e.instructions.md), el [formato del catálogo](.github/instructions/playwright.instructions.md) y el [ejemplo ejecutable](tests/ejemplos/inicio.ui.spec.ts).

### Preparar el entorno

Con Node 24, npm 11 y acceso al registro corporativo, ejecuta `npm install` y `npm run install:browsers` desde la raíz. Copia `tests/.env.example` a `tests/.env` si necesitas cambiar URLs, datos o grabación. Inicia la app con `npm run dev -- --host 0.0.0.0 --port 4200` y deja esa terminal abierta.

- **Windows con WSL.** Trabaja desde WSL. El lanzador usa Node de Windows y Edge para Chromium. `WIN_NODE` admite la ruta WSL a `node.exe` y `BROWSER_PATH` la ruta Windows a Edge. La instalación de navegadores descarga Firefox, WebKit y FFmpeg. Si la red restringe las descargas, usa el espejo autorizado de la organización. Para probar solo Edge puedes preparar los videos con `npm run install:ffmpeg`.
- **macOS.** Usa Node y la terminal locales. `install:browsers` instala Chromium, Firefox y WebKit de Playwright. Si cambias de versión de Playwright, repite la instalación.
- **Integración.** `BASE_URL` selecciona el frontend. `API_URL` habilita la integración. Verifica que la aplicación o su proxy apunten al backend de pruebas autorizado. Declarar esa variable por sí sola no redirige las llamadas.

### Comandos de ejecución

Ejecuta `npm run` seguido del script. Por ejemplo, `npm run test:e2e:todos -- --grep @ejemplo` prueba la portada en los cinco perfiles.

| Script | Alcance |
|---|---|
| `test:e2e:ppf` | Descubre la suite sin abrir navegadores y genera un Excel de diseño por funcionalidad. Contrasta los IDs y escenarios con la tabla de estrategia de `plan.md` cuando está disponible. Detecta duplicados, etiquetas inconsistentes y casos automáticos sin test. |
| `test:e2e` o `test:playwright` | Chromium de escritorio con mocks y, si existe `API_URL`, también integración. |
| `test:e2e:mock` o `test:e2e:chromium` | Solo Chromium con mocks. |
| `test:e2e:firefox` y `test:e2e:webkit` | Firefox o WebKit de escritorio con mocks. |
| `test:e2e:android` y `test:e2e:iphone` | Pixel 7 con Chromium o iPhone 13 con WebKit, emulados con mocks. |
| `test:e2e:todos` | Los cinco perfiles con mocks. |
| `test:e2e:int` y `test:e2e:int:todos` | Integración en Chromium o en los cinco perfiles. Excluye `@solo-mock`. |
| `test:e2e:no-impacto` | Solo `@no-impacto` en `ui-integracion`. Requiere que se observen las operaciones HTTP exitosas declaradas y se cumplan las aserciones. |
| `report:playwright` | Abre el informe HTML más reciente. |

Para elegir un perfil de integración usa, por ejemplo, `npm run test:playwright -- --project=ui-integracion-webkit`. Con `--list` puedes comprobar qué tests se seleccionan. WebKit permite comprobar compatibilidad con el motor de Safari. La emulación móvil no certifica el navegador de un dispositivo físico.

### Leer y entregar el Excel

Cada corrida crea una carpeta en `results/ppf/`. El Excel de diseño en `diseno/<funcionalidad>/PPF.xlsx` lista una vez cada ID, incluidos los manuales pendientes. En una ejecución, `<proyecto>/<funcionalidad>/PPF.xlsx` contiene los casos seleccionados y sus resultados, incluso si la suite falla. Un filtro o una ejecución de no impacto cubre solo ese subconjunto.

En **Casos de Prueba**, la columna F identifica el caso, J contiene los pasos y validaciones y N–Q contienen estado, detalle, fecha y ejecutor. En O puedes abrir la primera evidencia del último intento con adjuntos. Conserva el Excel y su carpeta `evidencias/` juntos al compartirlos. Cuenta IDs únicos para medir cobertura funcional y resultados por perfil para medir compatibilidad.

Para seleccionar un flujo de no impacto, Copilot registra en el caso las operaciones exitosas necesarias, por ejemplo `"noImpacto": ["GET /api/estado"]`. La función `casosDe` añade el tag y el fixture comprueba que se observaron esas respuestas en integración. Usa rutas del contrato de la aplicación y verifica el resultado en pantalla. El ejemplo de portada carece de una operación de negocio y por eso queda fuera de esta selección.

Los mocks permiten capturas, videos y trazas al fallar. En integración, las trazas están desactivadas y solo se graban capturas y video si `E2E_GRABAR_QA=true` con datos sintéticos autorizados. `E2E_SIN_GRABACION=true` desactiva las grabaciones en todos los perfiles. Revisa los archivos antes de compartirlos. `results/ppf/`, `test-results/`, `playwright-report/` y `tests/.env` quedan fuera de Git.

## version

el script `version` se utiliza para actualizar el archivo de registro de cambios (CHANGELOG.md) , para ejecutarlo, utiliza el comando:

```bash
npm run version
```

## prepare

el script `prepare` se utiliza para configurar husky en el proyecto, para ejecutarlo, utiliza el comando:

```bash
npm run prepare
```

FIX v.1.0.3: 
Actualizacion Beche-utils
Actualización arandano. Se elimina código Ds.
Incorporación instana
Incorporación funciones de encriptación
Solucionar errores en test unitarios 
(11/02/2025) Aporte: Celula Arés - Jaimary Gamboa.
 
