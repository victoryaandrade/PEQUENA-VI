const expoPreset = require('jest-expo/jest-preset');
module.exports = {
  preset: 'jest-expo',
  transformIgnorePatterns: expoPreset.transformIgnorePatterns.map((pattern) =>
    pattern.replace(
      'node_modules/(?!',
      'node_modules/(?!(?:htmlparser2|domhandler|domutils|dom-serializer|domelementtype|entities)(?:/|$)|',
    ),
  ),
  testTimeout: 15000,
  testMatch: ['<rootDir>/tests/**/*.test.ts', '<rootDir>/tests/**/*.test.tsx'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  collectCoverageFrom: ['src/shared/utils/**/*.ts', 'src/features/workspace/schemas.ts'],
};
