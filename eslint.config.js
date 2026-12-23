// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  expoConfig,
  eslintPluginPrettierRecommended,
  {
    rules: {
      // `fc.assert(fc.property(...))` is how fast-check documents its API.
      'import/no-named-as-default-member': 'off',
    },
  },
  {
    files: ['tests/**/*.{ts,tsx}'],
    rules: {
      // jest.isolateModules, jest.mock factories and route tables load modules at run time.
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    ignores: ['dist/*', 'coverage/*'],
  },
]);
