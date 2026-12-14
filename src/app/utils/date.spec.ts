import { dayjs, formatDate, getCurrentDate, validateAfterOrBeforeDate } from './date/date';

describe('utilidades de fecha', () => {
	it('debe devolver la fecha actual como un valor de Dayjs', () => {
		const now = getCurrentDate();
		expect(dayjs.isDayjs(now)).toBe(true);
		expect(now.isValid()).toBe(true);
	});

	it('debe formatear una fecha proporcionada explícitamente', () => {
		expect(formatDate('YYYY-MM-DD', dayjs('2026-03-05'))).toBe('2026-03-05');
	});

	it('debe formatear la fecha actual cuando no se proporciona ninguna fecha', () => {
		jest.useFakeTimers().setSystemTime(new Date('2026-03-05T12:00:00Z'));
		try {
			expect(formatDate('YYYY-MM-DD')).toBe('2026-03-05');
		} finally {
			jest.useRealTimers();
		}
	});

	it('debe verificar fechas antes o después de otra fecha', () => {
		const initialDate = dayjs('2026-03-06');
		const finalDate = dayjs('2026-03-05');
		expect(validateAfterOrBeforeDate(initialDate, finalDate, 'after')).toBe(true);
		expect(validateAfterOrBeforeDate(initialDate, finalDate, 'before')).toBe(true);
		expect(validateAfterOrBeforeDate(finalDate, initialDate, 'before')).toBe(false);
	});
});
