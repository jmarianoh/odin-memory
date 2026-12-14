export type StepState = 'active' | 'alert' | 'inactive' | 'success' | 'wrong';

export interface ISteps {
	dataSource: Step[];
	active: number;
	showStepper: boolean;
}

export enum StepId {
	selection,
	signed,
	voucher,
}

interface Step {
	id: StepId;
	label: string;
	state: StepState;
	path: string;
	showExportButton: boolean;
	showPdfButton: boolean;
}
