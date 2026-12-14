# odin-memory

Memoria persistente para GitHub Copilot (VS Code y Copilot CLI).

Un agente de IA olvida todo al terminar la sesión. odin-memory le da una memoria local, buscable y compartible:

```
Copilot (VS Code / Copilot CLI)
    ↓ MCP stdio
odin (Node.js ≥ 24)
    ↓
SQLite + FTS5 (~/.odin-memory/odin.db)
```

- **Servidor MCP** con herramientas `mem_*` (guardar, buscar, contexto, sesiones, revisión, conflictos).
- **CLI** `odin` y **API HTTP local** (puerto 7438), en primer plano (`odin serve`) o en segundo plano (`odin run -d`).
- **Búsqueda** que no distingue tildes, con filtros por proyecto, tipo, ámbito y organización.
- **Git Sync**: chunks comprimidos para compartir memoria entre máquinas.
- **Doctor** y **self-tests** de diagnóstico.
- **TUI** para explorar lo que el agente recuerda.
- **Cloud** opcional: réplica y acceso compartido con dashboard web.

## Requisitos

Node.js 24 o superior. No requiere compilar módulos nativos: usa `node:sqlite`.

## Uso rápido

```bash
npm install
node bin/odin.js version
npm test
```

### Servidor en segundo plano

```bash
odin run -d        # arranca el servidor HTTP separado de la terminal
odin ps            # estado, puerto y versión
odin logs -f       # sigue el registro
odin restart       # lo reinicia en el mismo puerto
odin stop          # lo detiene
```

### Organizaciones

`org` es una etiqueta opcional para agrupar proyectos (un cliente, un equipo). Se indica al guardar o se hereda de `.odin-memory/config.json`:

```json
{ "project_name": "mi-proyecto", "org": "mi-equipo" }
```

```bash
odin search "autenticación" --all --org mi-equipo
odin projects list --org mi-equipo
```

### Desinstalar

```bash
scripts/desinstalar-odin.sh          # simulacro: muestra lo que haría
scripts/desinstalar-odin.sh --yes    # lo hace; antes guarda una copia de tus datos en $HOME
```

Detiene todos los procesos de odin y borra `~/.odin-memory`; con `--keep-data` conserva los datos.

## Estado

En construcción por fases. El plan y la especificación para reconstruir el proyecto desde cero están en [`implementacion/`](implementacion/README.md).

## Licencia

MIT. Ver [LICENSE](LICENSE).
