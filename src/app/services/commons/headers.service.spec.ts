import { APPLICATION } from '@utils/constants';
import { HeadersService } from './headers.service';

describe('HeadersService', () => {
	let service: HeadersService;

	beforeEach(() => {
		service = new HeadersService();
	});

	it('debe crear el servicio', () => {
		expect(service).toBeTruthy();
	});

	it('debe devolver los encabezados predeterminados con la etapa especificada', () => {
		const stage = 'testing';
		const headers = service.getDefaultHeaders(stage);

		expect(headers.get('config-loader')).toBe('true');
		expect(headers.get('nombreAplicacion')).toBe(APPLICATION);
		expect(headers.get('etapa')).toBe(stage);
	});
});
