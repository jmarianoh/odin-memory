
## Reglas del kit para specify (preset sdd-express)

Estas reglas prevalecen sobre las anteriores si hay conflicto.

1. **Idioma.** Redacta `spec.md` y `checklists/requirements.md` en español. Mantén tal cual los marcadores que usan otros comandos: `[NEEDS CLARIFICATION: ...]`, `FR-###` y `SC-###`.
2. **IDs de escenario.** Cada escenario de aceptación lleva un ID único `ESC-US<n>-<nn>`: número de la historia y correlativo de dos dígitos (`ESC-US1-01`, `ESC-US1-02`, `ESC-US2-01`). Al editar una spec existente, no renumeres: los escenarios nuevos toman el siguiente número libre.
3. **Verificable desde fuera.** Cada escenario se debe poder comprobar en la respuesta HTTP del servicio (status y cuerpo). Si no se puede, reescríbelo o márcalo con `[NEEDS CLARIFICATION: ...]`.
4. **Datos existentes.** Si un escenario depende de registros existentes (un cliente, una cuenta, un producto), descríbelos en el "Dado" sin inventar valores concretos; `/speckit-plan` definirá qué registro precargado se usa.
5. **Checklist de calidad.** Agrega a `checklists/requirements.md` el ítem: `- [ ] Cada escenario de aceptación tiene un ID ESC-US<n>-<nn> único y es verificable desde el API`.
