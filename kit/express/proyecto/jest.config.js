// Kit SDD · Express (ESM). Jest para tests unitarios junto al código (src/**/*.test.js).
// Corre con: node --experimental-vm-modules node_modules/jest/bin/jest.js (script npm test).
// tests/ es solo de Playwright: Jest no la mira.

/** @type {import('jest').Config} */
export default {
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.test.js'],
  transform: {},
};
