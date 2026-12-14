import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { ParentInteractorService } from 'beche-utils-lib';
import { environment } from 'src/environments/environment';
import { of } from 'rxjs';

jest.mock('beche-utils-lib');

describe('AppComponent', () => {
	let component: AppComponent;
	let parentInteractorService: jest.Mocked<ParentInteractorService>;
	const originalProductionDescriptor = Object.getOwnPropertyDescriptor(environment, 'production');

	afterEach(() => {
		if (originalProductionDescriptor) {
			Object.defineProperty(environment, 'production', originalProductionDescriptor);
		}
	});

	beforeEach(() => {
		const parentInteractorServiceMock = {
			setEnvironment: jest.fn(),
			startRefreshing: jest.fn(),
			startMonitorInstana: jest.fn().mockReturnValue(of(null)),
		};

		TestBed.configureTestingModule({
			imports: [AppComponent],
			providers: [{ provide: ParentInteractorService, useValue: parentInteractorServiceMock }],
		});

		component = TestBed.createComponent(AppComponent).componentInstance;
		parentInteractorService = TestBed.inject(ParentInteractorService) as jest.Mocked<ParentInteractorService>;
	});

	it('debe crear el componente', () => {
		expect(component).toBeTruthy();
	});

	it('debe tener el título correcto', () => {
		expect(component.title).toBe('ejemplo-angular-web-app');
	});

	describe('ngOnInit', () => {
		it('debe llamar a setEnvironment con el entorno correcto', () => {
			component.ngOnInit();

			expect(parentInteractorService.setEnvironment).toHaveBeenCalledWith(environment);
		});

		it('debe llamar a startRefreshing si environment.production es verdadero', () => {
			Object.defineProperty(environment, 'production', { value: true, configurable: true });
			component.ngOnInit();

			expect(parentInteractorService.startRefreshing).toHaveBeenCalled();
		});

		it('no debe llamar a startRefreshing si environment.production es falso', () => {
			Object.defineProperty(environment, 'production', { value: false, configurable: true });
			component.ngOnInit();

			expect(parentInteractorService.startRefreshing).not.toHaveBeenCalled();
		});
	});
});
