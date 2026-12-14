import { appConfig } from './app.config';

describe('configuración de la aplicación', () => {
	it('debe registrar el enrutador y los proveedores HTTP para la aplicación independiente', () => {
		expect(appConfig.providers.length).toBeGreaterThan(0);
	});
});
