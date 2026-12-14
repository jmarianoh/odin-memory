import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { StepperStore } from './stepper-store';

describe('StepperStore', () => {
	let store: StepperStore;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [StepperStore, { provide: Router, useValue: { navigate: jest.fn() } }],
		});

		store = TestBed.inject(StepperStore);
	});

	it('debe iniciar con el primer paso activo', () => {
		const state = store.state();

		expect(state.active).toBe(0);
		expect(state.dataSource[0].state).toBe('active');
		expect(state.dataSource[1].state).toBe('inactive');
	});

	it('debe marcar el paso anterior como exitoso al avanzar', () => {
		store.nextStep();

		const state = store.state();
		expect(state.active).toBe(1);
		expect(state.dataSource[0].state).toBe('success');
		expect(state.dataSource[1].state).toBe('active');
		expect(state.dataSource[2].state).toBe('inactive');
	});

	it('no debe cambiar el estado al avanzar desde el último paso', () => {
		store.nextStep();
		store.nextStep();
		const stateAtLastStep = store.state();

		store.nextStep();

		expect(store.state()).toBe(stateAtLastStep);
	});

	it('no debe cambiar el estado al retroceder desde el primer paso', () => {
		const stateAtFirstStep = store.state();

		store.backStep();

		expect(store.state()).toBe(stateAtFirstStep);
	});

	it('debe activar el paso anterior al retroceder', () => {
		store.nextStep();
		store.backStep();

		const state = store.state();
		expect(state.active).toBe(0);
		expect(state.dataSource[0].state).toBe('active');
		expect(state.dataSource[1].state).toBe('inactive');
	});
});
