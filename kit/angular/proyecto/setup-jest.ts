// Kit SDD · Angular. Entorno de TestBed para Jest (jest-preset-angular).
// Apps con zone.js (lo habitual en Angular 20). Si la app es zoneless
// (provideZonelessChangeDetection y sin zone.js en polyfills), reemplaza por:
//   import { setupZonelessTestEnv } from 'jest-preset-angular/setup-env/zoneless';
//   setupZonelessTestEnv();
import { setupZoneTestEnv } from 'jest-preset-angular/setup-env/zone';

setupZoneTestEnv();
