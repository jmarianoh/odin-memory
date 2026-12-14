import { TestBed } from '@angular/core/testing';

import { ParentInteractorService } from 'beche-utils-lib';
import { ExcelService } from './excel.service';

export class ParentInteractorServiceMock {
	getLoginData() {
		return {
			extra: {
				razonSocial: 'Movistar',
				nombreUsuario: 'Maria Perez',
				oficina: 'Oficina Central',
				nombreEjecutivo: 'Carlos Diaz',
				nombreDeFantasia: '',
				emailEjecutivo: 'el@test.cl',
				codOficina: '929292',
			},
			personaEmpresa: {
				rut: '59292929',
				digito: 'k',
			},
			personaNatural: {
				rut: '12928292',
				digito: '2',
			},
		};
	}
}

jest.mock('beche-utils-lib', () => ({
	ExcelDocument: jest.fn().mockImplementation(() => ({
		addHojaFormato1Multi: jest.fn(),
		addHojaData: jest.fn(),
		download: jest.fn(),
		addHojaFormato1: jest.fn(),
	})),
	ParentInteractorService: jest.fn().mockImplementation(() => ({
		getLoginData: jest.fn(),
	})),
}));

describe('ExcelService', () => {
	let service: ExcelService;
	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [],
			providers: [{ provide: ParentInteractorService, useClass: ParentInteractorServiceMock }],
		}).compileComponents();
		service = TestBed.inject(ExcelService);
	});

	it('debe crear', () => {
		expect(service).toBeTruthy();
	});

	it('debe crear documento excell correctamente', () => {
		expect(service.createExcel()).toBeTruthy();
	});

	it('debe devolver false cuando falla la creación del documento', async () => {
		jest.spyOn(service, 'createDocumentHeaders').mockImplementation(() => {
			throw new Error('Unable to create document headers');
		});

		await expect(service.createExcel()).resolves.toBe(false);
	});
});
