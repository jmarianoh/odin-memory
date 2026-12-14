import { EBackendResponseType } from '@interfaces/http.interface';
import { TInitialFilters } from '@interfaces/initial-filters.interface';
import { IResponse } from '@interfaces/response.interface';
import { ENDPOINTS } from '@utils/constants';
import { StubbyData } from 'stubby';

const INITIAL_FILTERS_BACKEND_PAYLOAD_MOCK: TInitialFilters = {
	hasAccess: false,
	lastUpdate: '2024-10-12T14:30:00-03:00',
	optionList: [
		{
			id: 1,
			description: 'Cuentas Tipo A',
		},
		{
			id: 2,
			description: 'Cuentas Tipo B',
		},
		{
			id: 3,
			description: 'Cuentas Tipo C',
		},
	],
};

const INITIAL_FILTERS_RESPONSE_MOCK: IResponse<TInitialFilters> = {
	codigo: 200,
	mensaje: '[MOCKS] Filtros Obtenidos correctamente',
	resultado: EBackendResponseType.Success,
	codigoOperacion: 'AA.BB.CC',
	mensajeNegocio: '',
	payload: INITIAL_FILTERS_BACKEND_PAYLOAD_MOCK,
};

export const INITIAL_FILTERS_ENDPOINT_STUB: StubbyData = {
	request: {
		url: `^/${ENDPOINTS.getFilters}$`,
		method: 'GET',
	},
	response: {
		status: 200,
		latency: 800,
		headers: {
			'content-type': 'application/json',
		},
		body: JSON.stringify(INITIAL_FILTERS_RESPONSE_MOCK),
	},
};
