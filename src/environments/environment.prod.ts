import { TAppEnvironment } from '@interfaces/app-environment.interface';

export const environment: TAppEnvironment = {
	production: true,
	hostBff: `${location.origin}`,
	hostRsaService: `${location.origin}`,
	securityModuleUrl: `${location.origin}`,
};
