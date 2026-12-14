import { Pipe, PipeTransform } from '@angular/core';

const units = {
	CLP: {
		predeterminado: 'pesos',
		singular: 'peso',
		plural: 'de pesos',
	},
	UF: {
		predeterminado: 'U,F',
		singular: 'U,F',
		plural: 'de U,F',
	},
	USD: {
		predeterminado: '$',
		singular: '$',
		plural: '$',
	},
	EUR: {
		predeterminado: 'euros',
		singular: 'euro',
		plural: 'de euros',
	},
	'%': {
		predeterminado: '%',
		singular: '%',
		plural: '%',
	},
};

@Pipe({
	name: 'aria_monto',
	standalone: true,
})
export class AriaMontoPipe implements PipeTransform {
	transform(value: number, label: string = '', unit = 'CLP'): string {
		const { singular, plural, predeterminado } = units[unit];
		const texto = value === 1 ? singular : value >= 1000000 ? plural : predeterminado;
		return `, ${label || ''} ${new Intl.NumberFormat('de-DE').format(value)} ${texto}`;
	}
}
