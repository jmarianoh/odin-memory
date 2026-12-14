import { TestBed } from '@angular/core/testing';
import { PdfService } from './pdf.service';
import { ParentInteractorService } from 'beche-utils-lib';
import { HttpClientTestingModule } from '@angular/common/http/testing';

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
	PdfDocumentMovimientos: jest.fn().mockImplementation(() => ({
		configureHeader: jest.fn(),
		addTitle: jest.fn(),
		addHtmlElement: jest.fn(),
		addTable: jest.fn(),
		createFooter: jest.fn(),
		open: jest.fn(),
	})),
	ParentInteractorService: jest.fn().mockImplementation(() => ({
		getLoginData: jest.fn(),
	})),
}));

describe('PdfService', () => {
	let service: PdfService;
	let docMock: { addHtmlElement: jest.Mock; open: jest.Mock };
	beforeEach(() => {
		docMock = {
			addHtmlElement: jest.fn(),
			open: jest.fn(),
		};
		TestBed.configureTestingModule({
			providers: [PdfService, { provide: ParentInteractorService, useClass: ParentInteractorServiceMock }],
			imports: [HttpClientTestingModule],
		});

		const saldoContentElement = document.createElement('div');
		saldoContentElement.id = 'card';
		document.body.appendChild(saldoContentElement);

		service = TestBed.inject(PdfService);
	});
	afterEach(() => {
		jest.clearAllMocks();
		jest.restoreAllMocks();
		document.body.innerHTML = '';
	});

	it('debe crear', () => {
		expect(service).toBeTruthy();
	});

	it('debe crear el documento pdf correctamente', async () => {
		const resp = await service.createPdf();
		expect(resp).toBeTruthy();
	});

	it('debe retornar falso si ocurre un error durante la creación del PDF', async () => {
		jest.spyOn(document, 'getElementById').mockImplementation(() => {
			throw new Error('Element not found');
		});

		const result = await service.createPdf();
		expect(result).toBeFalsy();
	});

	it('debe crear el PDF cuando el elemento opcional de la tarjeta está ausente', async () => {
		document.getElementById('card')?.remove();
		await expect(service.createPdf()).resolves.toBe(true);
	});
});
