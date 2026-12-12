import { join } from 'node:path';
import { forbiddenImports, listSourceFiles } from '@tests/support/architecture-scan';

const PRESENTATION_ROOT = join(process.cwd(), 'src', 'presentation');

describe('presentation architecture', () => {
  it('finds the presentation source files', () => {
    expect(listSourceFiles(PRESENTATION_ROOT).length).toBeGreaterThan(0);
  });

  it('does not import infrastructure, AsyncStorage or the route layer', () => {
    expect(
      forbiddenImports(PRESENTATION_ROOT, {
        packages: [/^@react-native-async-storage($|\/)/],
        paths: ['src/infrastructure', 'src/app'],
      }),
    ).toEqual([]);
  });

  it('reaches use cases and persistence from hooks only through useServices()', () => {
    expect(
      forbiddenImports(join(PRESENTATION_ROOT, 'hooks'), {
        paths: ['src/application/use-cases', 'src/application/persistence'],
      }),
    ).toEqual([]);
  });
});
