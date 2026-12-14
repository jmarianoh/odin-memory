import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { StepperStore } from '../../store/stepper/stepper-store';
import { ISteps } from '../../store/stepper/stepper-store.model';
import { StepperComponent } from './stepper.component';

describe('StepperComponent', () => {
	let component: StepperComponent;
	let fixture: ComponentFixture<StepperComponent>;
	let store: StepperStore;
	let state: WritableSignal<ISteps>;

	beforeEach(async () => {
		state = signal<ISteps>({
			active: 0,
			showStepper: true,
			dataSource: [
				{ id: 0, label: '1.Selección', state: 'active', path: 'search', showExportButton: true, showPdfButton: false },
				{ id: 1, label: '2.Confirmación', state: 'inactive', path: 'signature', showExportButton: false, showPdfButton: false },
				{ id: 2, label: '3.Comprobante', state: 'inactive', path: 'voucher', showExportButton: false, showPdfButton: true },
			],
		});

		store = {
			state,
			nextStep: jest.fn(() => {
				state.update(current => ({
					...current,
					active: 1,
					dataSource: current.dataSource.map((step, index) => {
						if (index === 0) return { ...step, state: 'success' };
						if (index === 1) return { ...step, state: 'active' };
						return step;
					}),
				}));
			}),
			backStep: jest.fn(() => {
				state.update(current => ({
					...current,
					active: 0,
					dataSource: current.dataSource.map((step, index) => {
						if (index === 0) return { ...step, state: 'active' };
						if (index === 1) return { ...step, state: 'inactive' };
						return step;
					}),
				}));
			}),
		} as unknown as StepperStore;

		await TestBed.configureTestingModule({
			imports: [StepperComponent],
			providers: [{ provide: StepperStore, useValue: store }],
		}).compileComponents();

		fixture = TestBed.createComponent(StepperComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it('debe crear el componente', () => {
		expect(component).toBeTruthy();
	});

	it('should update the rendered step states when going back', () => {
		store.nextStep();
		fixture.detectChanges();

		let steps = fixture.nativeElement.querySelectorAll('asd-step') as NodeListOf<HTMLElement>;
		expect(steps[0].classList).toContain('asd-step__state--success');
		expect(steps[1].classList).toContain('asd-step__state--active');

		store.backStep();
		fixture.detectChanges();

		steps = fixture.nativeElement.querySelectorAll('asd-step') as NodeListOf<HTMLElement>;
		expect(steps[0].classList).toContain('asd-step__state--active');
		expect(steps[1].classList).toContain('asd-step__state--inactive');
	});

	it('should update the rendered step states when advancing', () => {
		store.nextStep();
		fixture.detectChanges();

		const steps = fixture.nativeElement.querySelectorAll('asd-step') as NodeListOf<HTMLElement>;
		expect(steps[0].classList).toContain('asd-step__state--success');
		expect(steps[1].classList).toContain('asd-step__state--active');
	});
});
