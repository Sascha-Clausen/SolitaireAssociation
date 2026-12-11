import { join } from 'node:path';
import { forbiddenImports, listSourceFiles } from '@tests/support/architecture-scan';

const INFRASTRUCTURE_ROOT = join(process.cwd(), 'src', 'infrastructure');

describe('infrastructure architecture', () => {
  it('finds the infrastructure source files', () => {
    expect(listSourceFiles(INFRASTRUCTURE_ROOT).length).toBeGreaterThan(0);
  });

  it('does not import React, React Native, Expo Router, presentation or the route layer', () => {
    expect(
      forbiddenImports(INFRASTRUCTURE_ROOT, {
        packages: [
          /^react($|\/)/,
          /^react-dom($|\/)/,
          /^react-native($|\/)/,
          /^expo-router($|\/)/,
        ],
        paths: ['src/presentation', 'src/app'],
      }),
    ).toEqual([]);
  });
});
