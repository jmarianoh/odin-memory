import { Component, DebugElement, ViewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, FormControl, FormGroup } from '@angular/forms';
import { FormatRutDirective } from './format-rut.directive';
import { formatRUT } from '@utils/formatRut';

jest.mock('@utils/formatRut');

@Component({
	selector: 'be-test-format-rut',
	template: `
		<form [formGroup]="form">
			<input type="text" beFormatRut formControlName="rut" data-testid="rut-input" #rutInput />
		</form>
	`,
	standalone: true,
	imports: [ReactiveFormsModule, FormatRutDirective],
})
class TestFormatRutComponent {
	@ViewChild('rutInput', { read: FormatRutDirective }) directive!: FormatRutDirective;
	form = new FormGroup({
		rut: new FormControl(''),
	});
}

describe('FormatRutDirective', () => {
	let component: TestFormatRutComponent;
	let fixture: ComponentFixture<TestFormatRutComponent>;
	let directive: FormatRutDirective;
	let inputElement: HTMLInputElement;

	beforeEach(() => {
		jest.clearAllMocks();
		(formatRUT as jest.Mock).mockImplementation((rut: string) => {
			// Simular el comportamiento real de formatRUT
			const id = rut.substring(0, rut.length - 1);
			let dv = rut.slice(-1).toUpperCase();
			// Agregar puntos al número cada 3 dígitos
			const formattedId = id.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
			return `${formattedId}-${dv}`;
		});

		TestBed.configureTestingModule({
			imports: [TestFormatRutComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(TestFormatRutComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
		directive = component.directive;
		inputElement = fixture.nativeElement.querySelector('input');
	});

	// ─── Constructor and Directive Creation ────────────────────────────────

	describe('creación de la directiva', () => {
		it('debe crear la directiva', () => {
			expect(directive).toBeTruthy();
		});

		it('debe aplicarse a input[beFormatRut]', () => {
			expect(inputElement).toBeTruthy();
			expect(inputElement.getAttribute('beFormatRut')).toBe('');
		});
	});

	// ─── Empty Input ────────────────────────────────────────────────────────

	describe('onInput - entrada vacía', () => {
		it('no debe procesar entrada vacía', () => {
			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });
			inputElement.value = '';

			directive.onInput(event);

			expect(formatRUT).not.toHaveBeenCalled();
		});

		it('debe limpiar el valor del control cuando la entrada son solo espacios', () => {
			component.form.get('rut')?.setValue('test');
			inputElement.value = '   ';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(component.form.get('rut')?.value).toBe('');
		});
	});

	// ─── Clean Input Processing ─────────────────────────────────────────────

	describe('onInput - limpieza de entrada', () => {
		it('debe eliminar caracteres especiales y mantener solo números, K o k', () => {
			inputElement.value = '12.345.678-9';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).toHaveBeenCalledWith('123456789');
		});

		it('debe manejar entrada con k minúscula', () => {
			inputElement.value = '12345678k';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).toHaveBeenCalledWith('12345678K');
		});

		it('debe manejar entrada con K mayúscula', () => {
			inputElement.value = '12345678K';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).toHaveBeenCalledWith('12345678K');
		});

		it('debe eliminar caracteres especiales como @, #, $, etc.', () => {
			inputElement.value = '1@2#3$4%5^6&7*8(9';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).toHaveBeenCalledWith('123456789');
		});
	});

	// ─── RUT Parsing (with letter DV) ───────────────────────────────────────

	describe('onInput - RUT con letra DV', () => {
		it('debe analizar RUT con letra K como DV', () => {
			inputElement.value = '12345678K';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).toHaveBeenCalledWith('12345678K');
		});

		it('debe analizar RUT con DV numérico', () => {
			inputElement.value = '123456789';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).toHaveBeenCalledWith('12345678' + '9');
		});
	});

	// ─── Single Digit Input ──────────────────────────────────────────────────

	describe('onInput - entrada de un solo dígito', () => {
		it('no debe formatear cuando la entrada es un solo dígito', () => {
			inputElement.value = '5';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).not.toHaveBeenCalled();
		});

		it('no debe formatear cuando la entrada es solo K', () => {
			inputElement.value = 'K';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).not.toHaveBeenCalled();
		});
	});

	// ─── Control Value Update ────────────────────────────────────────────────

	describe('onInput - actualización del valor del control', () => {
		it('debe actualizar el valor del formControl con RUT formateado', () => {
			inputElement.value = '12345678K';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(component.form.get('rut')?.value).toBe('12.345.678-K');
		});

		it('debe actualizar el formControl sin emitir eventos de cambio', () => {
			inputElement.value = '12345678K';
			const controlSpy = jest.spyOn(component.form.get('rut')!, 'setValue');

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(controlSpy).toHaveBeenCalledWith('12.345.678-K', { emitEvent: false });
		});
	});

	// ─── Complex Scenarios ──────────────────────────────────────────────────

	describe('onInput - escenarios complejos', () => {
		it('debe manejar RUT con separadores mixtos', () => {
			inputElement.value = '12.345-678K';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).toHaveBeenCalledWith('12345678K');
		});

		it('debe manejar RUT con espacios al principio y al final', () => {
			inputElement.value = '  12345678K  ';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).toHaveBeenCalledWith('12345678K');
		});

		it('debe manejar números RUT muy largos', () => {
			inputElement.value = '987654321098K';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).toHaveBeenCalledWith('987654321098K');
		});

		it('debe manejar RUT con múltiples caracteres K (solo la última K es DV)', () => {
			inputElement.value = 'K12345678K';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			// Solo el número y la última K se consideran
			expect(formatRUT).toHaveBeenCalledWith('12345678K');
		});

		it('debe manejar caracteres K consecutivos', () => {
			inputElement.value = '12345678KK';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).toHaveBeenCalledWith('12345678K');
		});

		it('debe manejar RUT de 2 dígitos con letra DV', () => {
			inputElement.value = '99K';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).toHaveBeenCalledWith('99K');
		});
	});

	// ─── Edge Cases ──────────────────────────────────────────────────────────

	describe('onInput - casos límite', () => {
		it('no debe llamar a formatRUT cuando la entrada queda vacía después de la limpieza', () => {
			inputElement.value = '!!!###$$$%%%';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).not.toHaveBeenCalled();
		});

		it('debe manejar entrada con solo k minúscula', () => {
			inputElement.value = 'k';

			const event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(formatRUT).not.toHaveBeenCalled();
		});

		it('debe manejar múltiples eventos en la misma entrada', () => {
			// Primer evento
			inputElement.value = '123';
			let event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });
			directive.onInput(event);

			// Segundo evento - agregar más dígitos
			inputElement.value = '1234567K';
			event = new Event('input');
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });
			directive.onInput(event);

			expect(formatRUT).toHaveBeenCalledTimes(2);
			expect(formatRUT).toHaveBeenNthCalledWith(1, '123');
			expect(formatRUT).toHaveBeenNthCalledWith(2, '1234567K');
		});
	});

	// ─── HTML Input Element Behavior ─────────────────────────────────────────

	describe('onInput - integración con elemento de entrada HTML', () => {
		it('debe funcionar con simulación de escritura en elemento de entrada real', () => {
			inputElement.value = '12345678K';
			const event = new InputEvent('input', { bubbles: true });
			Object.defineProperty(event, 'target', { value: inputElement, enumerable: true });

			directive.onInput(event);

			expect(component.form.get('rut')?.value).toBe('12.345.678-K');
		});
	});
});
