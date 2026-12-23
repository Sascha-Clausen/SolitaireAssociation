import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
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

  it('takes every color, radius, shadow and font of a screen or component from the theme', () => {
    const roots = ['components', 'screens'].map((folder) => join(PRESENTATION_ROOT, folder));
    roots.push(join(process.cwd(), 'src', 'app'));
    const tokenImport = /import\s*\{([^}]*)\}\s*from\s*'(?:\.\.\/|@\/presentation\/)theme'/;
    const offenders = roots
      .flatMap((root) => listSourceFiles(root))
      .filter((file) => {
        const match = tokenImport.exec(readFileSync(file, 'utf8'));
        return match !== null && /\b(colors|radii|shadows|gameTheme)\b/.test(match[1]);
      })
      .map((file) => relative(process.cwd(), file));
    expect(offenders).toEqual([]);
  });

  it('writes no color literal in a screen or component', () => {
    const roots = ['components', 'screens'].map((folder) => join(PRESENTATION_ROOT, folder));
    const colorLiteral = /'(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))'/;
    const offenders = roots
      .flatMap((root) => listSourceFiles(root))
      .filter((file) => colorLiteral.test(readFileSync(file, 'utf8')))
      .map((file) => relative(process.cwd(), file));
    expect(offenders).toEqual([]);
  });
});
