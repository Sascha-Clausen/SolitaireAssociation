/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  resolver: 'react-native-reanimated/jest/resolver',
  setupFiles: ['react-native-gesture-handler/jestSetup.js', '<rootDir>/tests/support/setup.ts'],
  setupFilesAfterEnv: ['<rootDir>/tests/support/setup-reanimated.ts'],
  testMatch: ['<rootDir>/tests/**/*.test.ts', '<rootDir>/tests/**/*.test.tsx'],
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/*.d.ts', '!src/app/**'],
  coverageDirectory: 'coverage',
  coverageThreshold: {
    global: {
      branches: 85,
      functions: 85,
      lines: 85,
      statements: 85,
    },
    // Trailing-slash keys group every file under a directory into one layer total.
    './src/domain/': {
      branches: 95,
      functions: 95,
      lines: 95,
      statements: 95,
    },
    './src/application/': {
      branches: 90,
      functions: 90,
      lines: 90,
      statements: 90,
    },
    './src/infrastructure/': {
      branches: 85,
      functions: 85,
      lines: 85,
      statements: 85,
    },
    './src/presentation/': {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
};
