export type TOptionList = {
	id: number;
	description: string;
};

export type TInitialFilters = {
	hasAccess: boolean;
	lastUpdate: string;
	optionList: TOptionList[];
};
