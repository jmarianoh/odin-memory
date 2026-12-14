import { firstValueFrom, of } from 'rxjs';
import { ExampleBffService } from './example-bff.service';
import { TestBed } from '@angular/core/testing';
import { HttpHandlerService } from '../commons/http-handler.service';
import { ENDPOINTS } from '@utils/constants';
import { environment } from '@env/environment';
import { TAccount, TAccountRequestBody } from '@interfaces/accounts.interface';
import { TInitialFilters } from '@interfaces/initial-filters.interface';

describe('ExampleBffService', () => {
	let service: ExampleBffService;
	let httpHandlerServiceMock: any;

	beforeEach(() => {
		httpHandlerServiceMock = {
			get: jest.fn().mockReturnValue(of({ payload: {} })),
			post: jest.fn().mockReturnValue(of({ payload: {} })),
		};

		TestBed.configureTestingModule({
			providers: [ExampleBffService, { provide: HttpHandlerService, useValue: httpHandlerServiceMock }],
		});

		service = TestBed.inject(ExampleBffService);
	});

	it('debe crear el servicio', () => {
		expect(service).toBeTruthy();
	});

	it('debe devolver los filtros y llamar a get con los parámetros correspondientes', async () => {
		const expectedUrl = `${environment.hostBff}/${ENDPOINTS.getFilters}`;
		const expectedStage = 'filtros';
		const expectedFilters: TInitialFilters = {
			hasAccess: true,
			lastUpdate: '2024-10-12T14:30:00-03:00',
			optionList: [{ id: 1, description: 'Cuentas Tipo A' }],
		};
		httpHandlerServiceMock.get.mockReturnValue(of({ payload: expectedFilters }));

		await expect(firstValueFrom(service.getFilters())).resolves.toEqual(expectedFilters);

		expect(httpHandlerServiceMock.get).toHaveBeenCalledWith(expectedStage, expectedUrl);
	});

	it('debe devolver las cuentas y llamar a post con los parámetros correspondientes', async () => {
		const expectedUrl = `${environment.hostBff}/${ENDPOINTS.accounts}`;
		const expectedStage = 'cuentas';
		const mockBody: TAccountRequestBody = { optionId: 1 };
		const expectedAccounts: TAccount[] = [
			{
				idCuenta: 'account-1',
				duenoCuenta: 'Maria Perez',
				nombreCuenta: 'Cuenta corriente',
				numeroCuenta: '1234567890',
				tarjetaCredito: 'visa',
				moneda: 'CLP',
				saldo: 125000,
				ultimaTransaccion: '2024-10-12T14:30:00-03:00',
			},
		];
		httpHandlerServiceMock.post.mockReturnValue(of({ payload: expectedAccounts }));

		await expect(firstValueFrom(service.getAccounts(mockBody))).resolves.toEqual(expectedAccounts);

		expect(httpHandlerServiceMock.post).toHaveBeenCalledWith(expectedStage, expectedUrl, mockBody);
	});
});
