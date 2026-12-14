import { Routes } from '@angular/router';
import { ExampleBffService } from './services/bff/example-bff.service';

export const routes: Routes = [
	{ path: '', pathMatch: 'full', redirectTo: '/ejemplo-app' },
	{
		path: 'ejemplo-app',
		loadComponent: () => import('./pages/example/example.component').then(comp => comp.ExampleComponent),
		providers: [ExampleBffService],
	},
];
