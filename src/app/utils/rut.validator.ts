import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Calcula el dígito verificador de un RUT Chileno
 * @param rut - El RUT sin dígito verificador (solo números)
 * @returns El dígito verificador (0-9 o K)
 */
export const calculateDV = (rut: string): string => {
	let sum = 0;
	let multiplier = 2;

	// Iterar de derecha a izquierda
	for (let i = rut.length - 1; i >= 0; i--) {
		sum += parseInt(rut[i]) * multiplier;
		multiplier++;
		if (multiplier > 7) {
			multiplier = 2;
		}
	}

	const remainder = 11 - (sum % 11);
	if (remainder === 11) {
		return '0';
	}
	if (remainder === 10) {
		return 'K';
	}
	return remainder.toString();
};

/**
 * Valida un RUT Chileno completo (con dígito verificador)
 * @param rutComplete - El RUT completo con guion (ej: 12345678-K o 12.345.678-K)
 * @returns true si el RUT es válido, false en caso contrario
 */
export const isValidRUT = (rutComplete: string): boolean => {
	if (!rutComplete) {
		return false;
	}

	// Remover puntos y guiones
	const cleanRut = rutComplete.replace(/[.-]/g, '').trim();

	// Validar que tenga al menos 8 caracteres (7 números + 1 DV)
	if (cleanRut.length < 8) {
		return false;
	}

	// Extraer el RUT sin DV y el DV
	const rut = cleanRut.substring(0, cleanRut.length - 1);
	const dv = cleanRut.substring(cleanRut.length - 1).toUpperCase();

	// Validar que el RUT sea todo números
	if (!/^\d+$/.test(rut)) {
		return false;
	}

	// Calcular el DV esperado
	const expectedDV = calculateDV(rut);

	// Comparar con el DV proporcionado
	return dv === expectedDV;
};

/**
 * Validador personalizado para RUT Chileno
 * Usar en FormControl: rutControl.setValidators([rutValidator()])
 */
export const rutValidator = (): ValidatorFn => {
	return (control: AbstractControl): ValidationErrors | null => {
		if (!control.value) {
			return null; // No validar si está vacío
		}

		if (isValidRUT(control.value)) {
			return null;
		}

		return { invalidRUT: true };
	};
};
