/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  resolver: 'react-native-reanimated/jest/resolver',
  // Three.js ships ES modules only; its CommonJS entry just re-requires them. Jest loads the
  // module build and Babel compiles it, with the rest of jest-expo's transform list.
  moduleNameMapper: {
    // `@/assets/*` is the repo-root assets folder, which the generic `@/*` alias would send to src.
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
    '^three$': '<rootDir>/node_modules/three/build/three.module.js',
  },
  transformIgnorePatterns: [
    '/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|@sentry/react-native|native-base|standard-navigation|three))',
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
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
