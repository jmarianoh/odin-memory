import { TAppEnvironment } from '@interfaces/app-environment.interface';
import { LOCAL_HOST } from '@utils/constants';

export const environment: TAppEnvironment = {
	production: false,
	hostBff: `${LOCAL_HOST}`,
	hostRsaService: `${LOCAL_HOST}`,
	securityModuleUrl: `${LOCAL_HOST}`,
};
