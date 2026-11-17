// Kit SDD · Angular. Jest para tests unitarios junto al código (src/**/*.spec.ts).
// tests/ es solo de Playwright: Jest no la mira.
const { createCjsPreset } = require('jest-preset-angular/presets/index.js');

/** @type {import('jest').Config} */
module.exports = {
  ...createCjsPreset(),
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.spec.ts'],
  setupFilesAfterEnv: ['<rootDir>/setup-jest.ts'],
};
