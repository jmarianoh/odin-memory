import { FormControl } from '@angular/forms';
import { calculateDV, isValidRUT, rutValidator } from './rut.validator';

	describe('utilidades de validación del RUT', () => {
	describe('calculateDV', () => {
		it('debe devolver cero para el resto especial cero', () => {
			expect(calculateDV('')).toBe('0');
		});

		it('debe devolver K para un resto de diez', () => {
			expect(calculateDV('6')).toBe('K');
		});

		it('debe ciclar los multiplicadores de siete de vuelta a dos', () => {
			expect(calculateDV('12345678')).toBe('5');
		});
	});

	describe('isValidRUT', () => {
		it('no debe aceptar valores vacíos y demasiado cortos', () => {
			expect(isValidRUT('')).toBe(false);
			expect(isValidRUT('1234567')).toBe(false);
		});

		it('no debe aceptar cuerpos no numéricos', () => {
			expect(isValidRUT('ABCDEF1-1')).toBe(false);
		});

		it('debe aceptar un RUT válido con puntuación', () => {
			expect(isValidRUT('12.345.678-5')).toBe(true);
		});

		it('debe aceptar un dígito de verificación K en minúscula', () => {
			expect(isValidRUT('00000006-k')).toBe(true);
		});

		it('no debe aceptar un dígito de verificación incorrecto', () => {
			expect(isValidRUT('12.345.678-0')).toBe(false);
		});
	});

	describe('rutValidator', () => {
		const validator = rutValidator();

		it('no debe validar un valor vacío', () => {
			expect(validator(new FormControl(''))).toBeNull();
		});

		it('debe aceptar un valor válido', () => {
			expect(validator(new FormControl('12.345.678-5'))).toBeNull();
		});

		it('debe devolver invalidRUT para un valor incorrecto', () => {
			expect(validator(new FormControl('12.345.678-0'))).toEqual({ invalidRUT: true });
		});
	});
});
