# Seguimiento de engram

| Fecha | Origen | Spec `implementacion/` | Notas |
|---|---|---|---|
| 2026-10-27 | v3.6.0 (`ee1d5ad`) | 0.1.0 | Punto de partida: se fija la versión base |
| 2026-12-13 | v3.7.2 (`c6ba9e3`) | 0.34.0 | 99 commits desde `ee1d5ad` (reporte en `reports/2026-12-13-ee1d5ad-c6ba9e3.md`). Detalle abajo |

## v3.7.2 → 0.32.0, 0.33.0 y 0.34.0

El punto de partida figuraba como `v3.6.0`, pero `ee1d5ad` está 19 commits después de ese tag. El destino es la última versión publicada, no `main`.

### Portado

- **0.32.0**: `820c7ba`, `0efd6ad` (`org`), `a536801` (tildes), `edf7127`, `b392045` (evidencia de borrado), índices `LOWER(project)`, catálogo anterior en `migrate-copy` (equivale a `590b403`, `fb38473`, `02e244f`, `110e165`, que admiten catálogos propios de engram).
- **0.33.0**: `e89a6f3`, `b14b59b`, `d7b6576`, `2b64002`, `b119630`, `23cf291`, `27973b8`, `164babd`, `0bf44c8`, `13fd703`, `bfdf6ab`, `94595d6`, `5cde7fd`, `03ce03a`. `366b729` no necesitó cambios: `cutBytes` ya respetaba UTF-8.
- **0.34.0**: `cb02c5d`, `ac6349b`, `d5ac07a` (servidor en segundo plano).

### Lagunas previas del port cerradas

- Autosync nunca ejecutaba la cuarentena automática; la función existía sin llamadores.
- La importación desde la nube no apartaba las relaciones cuyo extremo se borró en el servidor.

### Divergencias deliberadas

- La nube conserva `org`. El codec de chunks y las filas heredadas de engram lo descartan, con lo que la etiqueta se pierde al sincronizar.
- El bloqueo de arranque usa una transacción exclusiva de SQLite, porque Node no expone `flock`.
- `migrate-copy` admite solo los catálogos de odin (0.31.0 y el actual).

### Revisado y descartado

- Sin efecto visible (rendimiento y refactorización): `34471bb`, `2102090`, `6efffff`, `0c3d47a`, `b8598e6`, `598c58e`, `59ee7f2`, `2c321d5`, `97b5449`, `b0ecb20`, `2c71ca1`, `6259693`, `9567b54`, `9130b8e`, `3b8b8cf`, `18b7338`, `ed7131a`, `5dfd6fa`, `9dd1f29`, `51e73c7`.
- Integraciones de otros agentes, excluidas en `port-map.json`: `a6f66c2`, `66258eb`, `a465b6c`, `8d7ab6e`, `f96b613`, `a4e8592`, `9da9cf7`.
- Solo pruebas, CI, documentación o publicación: el resto.
