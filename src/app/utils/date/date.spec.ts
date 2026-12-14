import { dayjs, formatDate, getCurrentDate, validateAfterOrBeforeDate } from './date';

describe('utilidades de fecha', () => {
	afterEach(() => {
		jest.useRealTimers();
	});

	describe('getCurrentDate', () => {
		it('devuelve la fecha y hora actuales', () => {
			const now = new Date('2024-06-15T12:34:56.789Z');
			jest.useFakeTimers().setSystemTime(now);

			expect(getCurrentDate().valueOf()).toBe(now.getTime());
		});
	});

	describe('formatDate', () => {
		it('formatea la fecha proporcionada', () => {
			expect(formatDate('DD/MM/YYYY', dayjs('2024-02-03'))).toBe('03/02/2024');
		});

		it('formatea la fecha actual cuando no se proporciona una fecha', () => {
			jest.useFakeTimers().setSystemTime(new Date('2024-06-15T12:34:56.789Z'));

			expect(formatDate('YYYY')).toBe('2024');
		});
	});

	describe('validateAfterOrBeforeDate', () => {
		const earlierDate = dayjs('2024-01-01');
		const laterDate = dayjs('2024-01-02');

		it('comprueba si la fecha inicial es posterior a la fecha final', () => {
			expect(validateAfterOrBeforeDate(laterDate, earlierDate, 'after')).toBe(true);
			expect(validateAfterOrBeforeDate(earlierDate, laterDate, 'after')).toBe(false);
		});

		it('comprueba si la fecha final es anterior a la fecha inicial', () => {
			expect(validateAfterOrBeforeDate(laterDate, earlierDate, 'before')).toBe(true);
			expect(validateAfterOrBeforeDate(earlierDate, laterDate, 'before')).toBe(false);
		});
	});
});