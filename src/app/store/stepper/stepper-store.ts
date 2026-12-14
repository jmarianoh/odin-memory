import { inject, Injectable } from '@angular/core';
import { SignalStore } from '@bech/asd';
import { ISteps } from './stepper-store.model';
import { Router } from '@angular/router';
import { INIT_STEPPER } from './default-state';

@Injectable({
	providedIn: 'root',
})
export class StepperStore extends SignalStore<ISteps> {
	private readonly activeStep = this.select('active');
	router = inject(Router);

	constructor() {
		super(INIT_STEPPER);
	}

	public nextStep(): void {
		const currentStep = this.activeStep();
		if (currentStep >= this.state().dataSource.length - 1) return;

		const nextStep = currentStep + 1;
		this.set(
			'dataSource',
			this.state().dataSource.map((step, index) => {
				if (index === currentStep) return { ...step, state: 'success' };
				if (index === nextStep) return { ...step, state: 'active' };
				return step;
			})
		);
		this.set('active', nextStep);
	}

	public backStep(): void {
		const currentStep = this.activeStep();
		if (currentStep <= 0) return;

		const previousStep = currentStep - 1;
		this.set(
			'dataSource',
			this.state().dataSource.map((step, index) => {
				if (index === currentStep) return { ...step, state: 'inactive' };
				if (index === previousStep) return { ...step, state: 'active' };
				return step;
			})
		);
		this.set('active', previousStep);
	}
}
