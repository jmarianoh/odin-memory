import { IConvenio } from './convenio.interface';

export interface IFiltros {
	convenios: IConvenio[];
	usuarioMigrado: boolean;
}

export interface IFiltrosRequest {
	numNomina?: string;
	numConvenio?: string;
	rutBeneficiario?: string;
}
