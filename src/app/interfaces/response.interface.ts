import { TAccount } from './accounts.interface';
import { EBackendResponseType, THttpStatusCode } from './http.interface';
import { TInitialFilters } from './initial-filters.interface';
import { IPayroll } from './payroll.interface';
import { IState } from './state.interface';

// Nota: esto crece indefinidamente, con la referencia del generico basta
export interface IResponse<T = FiltersResponse | PayrollResponse | TInitialFilters | TAccount[]> {
	codigo: THttpStatusCode;
	mensaje?: string;
	mensajeNegocio?: string;
	resultado: EBackendResponseType;
	payload: T;
	codigoOperacion: string;
}

export interface FiltersResponse {
	estados: IState[];
}

export interface PayrollResponse {
	nominas: IPayroll[];
}

export interface IErrorResponse {
	error: Error;
}

export interface IError {
	codigo: number;
	mensaje: string;
	mensajeNegocio: string;
	resultado: string;
	payload?: unknown;
}
