import { AriaMontoPipe } from './aria-monto.pipe';

describe('AriamontoPipe', () => {
	it('debe crear una instancia', () => {
		const pipe = new AriaMontoPipe();
		expect(pipe).toBeTruthy();
	});

	describe('CLP', () => {
		it('debe retornar pesos', () => {
			const pipe = new AriaMontoPipe();
			expect(pipe.transform(0, 'label')).toBe(', label 0 pesos');
		});

		it('debe retornar peso', () => {
			const pipe = new AriaMontoPipe();
			expect(pipe.transform(1, 'label')).toBe(', label 1 peso');
		});

		it('debe retornar de pesos', () => {
			const pipe = new AriaMontoPipe();
			expect(pipe.transform(1000001, 'label')).toBe(', label 1.000.001 de pesos');
		});

		it('debe retornar valor y pesos', () => {
			const pipe = new AriaMontoPipe();
			expect(pipe.transform(1000000)).toBe(',  1.000.000 de pesos');
		});
	});
});
