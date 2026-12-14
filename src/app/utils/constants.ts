import { Endpoints } from '@interfaces/endpoints.interface';

const STUBBY_SERVER_PORT = 3000;
const APPLICATION = 'ConsultarNominas';
const DESA_HOST = 'https://desa-appempresas.bancoestado.cl';
const LOCAL_HOST = `http://localhost:${STUBBY_SERVER_PORT}`;
const BFF_URL = 'bff/v1/angular-ejemplo-app-bff';
const ENDPOINTS: Endpoints = {
	getFilters: `${BFF_URL}/getFilters`,
	accounts: `${BFF_URL}/accounts`,
};
const FUNCIONALITY = 'SVXPMN020';

export { APPLICATION, ENDPOINTS, FUNCIONALITY, BFF_URL, STUBBY_SERVER_PORT, DESA_HOST, LOCAL_HOST };
