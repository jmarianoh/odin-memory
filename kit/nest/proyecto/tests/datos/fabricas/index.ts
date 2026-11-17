import { fakerES as faker } from '@faker-js/faker';

// Kit SDD · fábricas de datos únicos para las pruebas.
// Todo lo que un test genere lleva el prefijo e2e- para poder identificarlo en el ambiente.
// Los registros precargados NO se generan aquí: se referencian en tests/datos/<carpeta>/datos.json.

/** Prefijo que identifica los datos generados por las pruebas. */
export const PREFIJO = 'e2e-';

/** Texto único y reconocible: e2e-<base>-<marca de tiempo>-<sufijo>. */
export function textoUnico(base = 'dato'): string {
  return `${PREFIJO}${base}-${Date.now()}-${faker.string.alphanumeric(6).toLowerCase()}`;
}

/** Correo único en un dominio reservado para pruebas. */
export function correoUnico(): string {
  return `${PREFIJO}${faker.string.alphanumeric(10).toLowerCase()}@ejemplo.test`;
}

/** Persona ficticia con nombre en español y correo único. */
export function persona() {
  return {
    nombre: faker.person.firstName(),
    apellido: faker.person.lastName(),
    correo: correoUnico(),
  };
}

/** Monto entero entre min y max (incluidos). */
export function monto(min = 1, max = 100_000): number {
  return faker.number.int({ min, max });
}

export { faker };
