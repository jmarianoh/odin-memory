export type TAccountRequestBody = {
	optionId: number;
};

export type TAccount = {
	idCuenta: string;
	duenoCuenta: string;
	nombreCuenta: string;
	numeroCuenta: string;
	tarjetaCredito: string;
	moneda: string;
	saldo: number;
	ultimaTransaccion: string;
};
