# Especificación de la funcionalidad: [NOMBRE DE LA FUNCIONALIDAD]

**Rama**: `[###-nombre-funcionalidad]`

**Creada**: [FECHA]

**Estado**: Borrador

**Entrada**: Descripción del usuario: "$ARGUMENTS"

<!--
  REGLAS DEL KIT DE PRUEBAS (no borrar este comentario):
  - La spec dice QUÉ y POR QUÉ. No menciona frameworks, librerías ni capas técnicas.
  - Se redacta en español. Los marcadores [NEEDS CLARIFICATION: ...], FR-### y SC-### se mantienen tal cual.
  - Cada escenario de aceptación lleva un ID único ESC-US<n>-<nn> (p. ej. ESC-US1-01).
    Cada ID tendrá al menos un test Playwright en tests/<###-funcionalidad>/ con el tag @ESC-US1-01.
  - Cada escenario debe poder verificarse desde fuera: en la pantalla (APP) o en la respuesta HTTP (BFF, API, MS).
  - Si un escenario depende de datos existentes (un cliente, una cuenta, un producto), se describe en el
    "Dado" sin inventar valores concretos; el plan define qué registro precargado se usa.
  - Al editar la spec, no se renumeran IDs existentes: los escenarios nuevos toman el siguiente número libre.
-->

## Escenarios de usuario y pruebas (User Scenarios & Testing) *(obligatorio)*

<!--
  IMPORTANTE: Las historias de usuario se PRIORIZAN como recorridos ordenados por importancia.
  Cada historia debe poder PROBARSE DE FORMA INDEPENDIENTE: si se implementa solo UNA,
  igual debe entregar un MVP (producto mínimo viable) con valor.

  Asigna prioridades (P1, P2, P3...), siendo P1 la más crítica. Cada historia debe poder:
  - Desarrollarse de forma independiente
  - Probarse de forma independiente
  - Desplegarse de forma independiente
  - Demostrarse a usuarios de forma independiente
-->

### Historia de usuario 1 - [Título breve] (Prioridad: P1)

[Describe este recorrido del usuario en lenguaje simple]

**Por qué esta prioridad**: [Explica el valor y por qué tiene esta prioridad]

**Prueba independiente**: [Cómo se prueba sola, p. ej. "Se prueba completa haciendo [acción concreta] y entrega [valor concreto]"]

**Escenarios de aceptación**:

1. **ESC-US1-01** · **Dado** [estado inicial], **Cuando** [acción], **Entonces** [resultado esperado]
2. **ESC-US1-02** · **Dado** [estado inicial], **Cuando** [acción], **Entonces** [resultado esperado]

---

### Historia de usuario 2 - [Título breve] (Prioridad: P2)

[Describe este recorrido del usuario en lenguaje simple]

**Por qué esta prioridad**: [Explica el valor y por qué tiene esta prioridad]

**Prueba independiente**: [Cómo se prueba sola]

**Escenarios de aceptación**:

1. **ESC-US2-01** · **Dado** [estado inicial], **Cuando** [acción], **Entonces** [resultado esperado]

---

### Historia de usuario 3 - [Título breve] (Prioridad: P3)

[Describe este recorrido del usuario en lenguaje simple]

**Por qué esta prioridad**: [Explica el valor y por qué tiene esta prioridad]

**Prueba independiente**: [Cómo se prueba sola]

**Escenarios de aceptación**:

1. **ESC-US3-01** · **Dado** [estado inicial], **Cuando** [acción], **Entonces** [resultado esperado]

---

[Agrega más historias si hace falta, cada una con su prioridad y sus IDs ESC-US<n>-<nn>]

### Casos borde (Edge Cases)

<!--
  ACCIÓN REQUERIDA: Reemplaza estos ejemplos por los casos borde reales.
  Si un caso borde debe verificarse con un test, conviértelo en un escenario con ID ESC dentro de su historia.
-->

- ¿Qué pasa cuando [condición límite]?
- ¿Cómo responde el sistema ante [escenario de error]?

## Requisitos (Requirements) *(obligatorio)*

<!--
  ACCIÓN REQUERIDA: Reemplaza estos ejemplos por los requisitos funcionales reales.
-->

### Requisitos funcionales (Functional Requirements)

- **FR-001**: El sistema DEBE [capacidad específica, p. ej. "permitir que los usuarios creen una cuenta"]
- **FR-002**: El sistema DEBE [capacidad específica, p. ej. "validar el formato del correo"]
- **FR-003**: Los usuarios DEBEN poder [interacción clave, p. ej. "restablecer su clave"]
- **FR-004**: El sistema DEBE [requisito de datos, p. ej. "guardar las preferencias del usuario"]
- **FR-005**: El sistema DEBE [comportamiento, p. ej. "registrar todos los eventos de seguridad"]

*Ejemplo de cómo marcar requisitos poco claros:*

- **FR-006**: El sistema DEBE autenticar a los usuarios mediante [NEEDS CLARIFICATION: método no especificado - correo y clave, SSO, OAuth?]
- **FR-007**: El sistema DEBE conservar los datos del usuario durante [NEEDS CLARIFICATION: plazo de retención no especificado]

### Entidades clave (Key Entities) *(incluir si la funcionalidad maneja datos)*

- **[Entidad 1]**: [Qué representa y sus atributos clave, sin detalles de implementación]
- **[Entidad 2]**: [Qué representa y su relación con otras entidades]

## Criterios de éxito (Success Criteria) *(obligatorio)*

<!--
  ACCIÓN REQUERIDA: Define criterios de éxito medibles e independientes de la tecnología.
-->

### Resultados medibles (Measurable Outcomes)

- **SC-001**: [Métrica medible, p. ej. "Los usuarios crean su cuenta en menos de 2 minutos"]
- **SC-002**: [Métrica medible, p. ej. "El sistema atiende 1000 usuarios concurrentes sin degradarse"]
- **SC-003**: [Métrica de satisfacción, p. ej. "El 90 % de los usuarios completa la tarea principal al primer intento"]
- **SC-004**: [Métrica de negocio, p. ej. "Bajan un 50 % los tickets de soporte sobre [X]"]

## Supuestos (Assumptions)

<!--
  ACCIÓN REQUERIDA: Reemplaza estos ejemplos por los supuestos reales, elegidos como valores
  razonables cuando la descripción no especificaba ciertos detalles.
-->

- [Supuesto sobre los usuarios, p. ej. "Los usuarios tienen conexión estable a internet"]
- [Supuesto sobre el alcance, p. ej. "La versión móvil queda fuera de la v1"]
- [Supuesto sobre datos o ambiente, p. ej. "Los datos de prueba existen precargados en el ambiente de QA"]
- [Dependencia de un sistema existente, p. ej. "Requiere acceso al API de perfiles de usuario"]
