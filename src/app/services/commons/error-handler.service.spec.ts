import { TestBed } from '@angular/core/testing';
import { ErrorHandlerService } from './error-handler.service';

describe('ErrorHandlerService', () => {
	let service: ErrorHandlerService;

	beforeEach(() => {
		TestBed.configureTestingModule({});
		service = TestBed.inject(ErrorHandlerService);
	});

	it('debe crear el servicio', () => {
		expect(service).toBeTruthy();
	});

	// ─── received ──────────────────────────────────────────────────────────────

	describe('received', () => {
		it('debe manejar resultado "N": establece el mensaje de negocio, limpia el código y activa modalErrorNegocio', () => {
			const error = new Error(
				JSON.stringify({
					error: {
						mensajeNegocio: 'Business error occurred',
						resultado: 'N',
						codigoOperacion: '12345',
					},
				})
			);

			service.received(error);

			expect(service.modalData.mensaje).toBe('Business error occurred');
			expect(service.modalData.codigo).toBe('');
			expect(service.modalErrorNegocio).toBe(true);
			expect(service.modalErrorTecnico).toBe(false);
		});

		it('debe usar el mensaje predeterminado para resultado "N" cuando falta mensajeNegocio', () => {
			const error = new Error(
				JSON.stringify({
					error: {
						resultado: 'N',
					},
				})
			);

			service.received(error);

			expect(service.modalData.mensaje).toBe(service.mensajeNegocio);
			expect(service.modalData.codigo).toBe('');
			expect(service.modalErrorNegocio).toBe(true);
		});

		it('debe manejar resultado "T": establece el mensaje y el código técnico y activa modalErrorTecnico', () => {
			const error = new Error(
				JSON.stringify({
					error: {
						mensajeNegocio: 'Technical error occurred',
						resultado: 'T',
						codigoOperacion: '67890',
					},
				})
			);

			service.received(error);

			expect(service.modalData.mensaje).toBe('Technical error occurred');
			expect(service.modalData.codigo).toBe('67890');
			expect(service.modalErrorNegocio).toBe(false);
			expect(service.modalErrorTecnico).toBe(true);
		});

		it('debe usar el mensaje predeterminado para resultado "T" cuando falta mensajeNegocio', () => {
			const error = new Error(
				JSON.stringify({
					error: {
						resultado: 'T',
						codigoOperacion: '67890',
					},
				})
			);

			service.received(error);

			expect(service.modalData.mensaje).toBe(service.mensajeNegocio);
			expect(service.modalData.codigo).toBe('67890');
			expect(service.modalErrorTecnico).toBe(true);
		});

		it('debe manejar un resultado distinto de "N"/"T": usa el mensaje predeterminado y código vacío, y activa modalErrorTecnico', () => {
			const error = new Error(
				JSON.stringify({
					error: {
						mensajeNegocio: 'Some other result',
						resultado: 'X',
						codigoOperacion: 'OP-999',
					},
				})
			);

			service.received(error);

			expect(service.modalData.mensaje).toBe(service.mensajeNegocio);
			expect(service.modalData.codigo).toBe(service.codigoOperacion);
			expect(service.modalErrorNegocio).toBe(false);
			expect(service.modalErrorTecnico).toBe(true);
		});

		it('debe manejar un objeto que no sea Error: establece el código ERR/A y activa modalErrorTecnico', () => {
			service.received({ message: 'Some error without expected format' });

			expect(service.modalData.mensaje).toBe(service.mensajeNegocio);
			expect(service.modalData.codigo).toBe('ERR/A');
			expect(service.modalErrorNegocio).toBe(false);
			expect(service.modalErrorTecnico).toBe(true);
		});

		it('debe manejar JSON inválido dentro de un Error: establece el código ERR/B y activa modalErrorTecnico', () => {
			service.received(new Error('invalid JSON format'));

			expect(service.modalData.mensaje).toBe(service.mensajeNegocio);
			expect(service.modalData.codigo).toBe('ERR/B');
			expect(service.modalErrorTecnico).toBe(true);
		});
	});

	// ─── showNegocioError ──────────────────────────────────────────────────────

	describe('showNegocioError', () => {
		it('debe establecer modalData desde IDataError y activar modalErrorAlerta', () => {
			service.showNegocioError({ titulo: 'Atención', mensaje: 'Usuario no migrado', codigo: '01-2' });

			expect(service.modalData.codigo).toBe('01-2');
			expect(service.modalData.mensaje).toBe('Usuario no migrado');
			expect(service.modalErrorAlerta).toBe(true);
		});

		it('debe cambiar modalErrorAlerta a false en una segunda llamada', () => {
			service.showNegocioError({ titulo: 'A', mensaje: 'B', codigo: 'C' });
			service.showNegocioError({ titulo: 'A', mensaje: 'B', codigo: 'C' });

			expect(service.modalErrorAlerta).toBe(false);
		});
	});
});
