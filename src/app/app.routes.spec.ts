import { routes } from './app.routes';
import { ExampleComponent } from './pages/example/example.component';

describe('rutas de la aplicación', () => {
	it('debe redirigir la ruta vacía a la ruta de la aplicación', () => {
		expect(routes[0]).toEqual({ path: '', pathMatch: 'full', redirectTo: '/ejemplo-app' });
	});

	it('debe cargar perezosamente la página de ejemplo y proporcionar su servicio BFF', async () => {
		const route = routes[1];
		expect(route.path).toBe('ejemplo-app');
		expect(await route.loadComponent?.()).toBe(ExampleComponent);
		expect(route.providers).toHaveLength(1);
	});
});
