import { Directive, ElementRef, HostListener, inject } from '@angular/core';
import { NgControl } from '@angular/forms';
import { formatRUT } from '@utils/formatRut';

@Directive({
	selector: 'input[beFormatRut]',
	standalone: true,
})
export class FormatRutDirective {
	private el = inject(ElementRef);
	private ngControl = inject(NgControl);

	@HostListener('input', ['$event'])
	onInput(event: Event): void {
		const input = (event.target as HTMLInputElement).value;
		if (!input) return;

		// Remover todos los caracteres que no sean números, K o k
		const cleanInput = input.replace(/[^\d kK]/g, '').trim();

		// Si no hay contenido, no hacer nada
		if (!cleanInput) {
			this.ngControl.control?.setValue('');
			return;
		}

		// Separar números del DV (última letra o número)
		const digitsOnly = cleanInput.replace(/[^\d]/g, '');
		const lastChar = cleanInput.slice(-1).toUpperCase();

		// Si el último carácter es una letra, considerarlo como DV
		// Si no, es parte del número
		let rut: string;
		let dv: string;

		if (/[A-Z]/.test(lastChar)) {
			rut = digitsOnly;
			dv = lastChar;
		} else {
			// Tomar los últimos 7 dígitos como DV potencial, el resto como número
			if (digitsOnly.length > 1) {
				rut = digitsOnly.substring(0, digitsOnly.length - 1);
				dv = digitsOnly.slice(-1);
			} else {
				rut = '';
				dv = digitsOnly;
			}
		}

		// Formatear solo si hay al menos un número
		if (rut) {
			const formatted = formatRUT(`${rut}${dv}`);
			this.ngControl.control?.setValue(formatted, { emitEvent: false });
		}
	}
}
