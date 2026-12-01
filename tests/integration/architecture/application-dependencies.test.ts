import { readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';

const SRC_ROOT = join(process.cwd(), 'src');
const APPLICATION_ROOT = join(SRC_ROOT, 'application');
const ALLOWED_ROOTS = [APPLICATION_ROOT, join(SRC_ROOT, 'domain')];
const IMPORT_PATTERN = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]([^'"]+)['"]/g;

function listSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      return listSourceFiles(fullPath);
    }
    return extname(entry.name) === '.ts' ? [fullPath] : [];
  });
}

function importSpecifiers(source: string): string[] {
  return Array.from(source.matchAll(IMPORT_PATTERN), (match) => match[1]);
}

function resolveSpecifier(file: string, specifier: string): string | null {
  if (specifier.startsWith('@/')) {
    return join(SRC_ROOT, specifier.slice(2));
  }

  if (specifier.startsWith('.')) {
    return resolve(dirname(file), specifier);
  }

  return null;
}

function isAllowed(resolvedPath: string): boolean {
  return ALLOWED_ROOTS.some(
    (root) => resolvedPath === root || resolvedPath.startsWith(`${root}${sep}`),
  );
}

describe('application architecture', () => {
  const files = listSourceFiles(APPLICATION_ROOT);

  it('finds the application source files', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it('imports only application and domain modules', () => {
    const violations = files.flatMap((file) =>
      importSpecifiers(readFileSync(file, 'utf8'))
        .filter((specifier) => {
          const resolved = resolveSpecifier(file, specifier);
          return resolved === null || !isAllowed(resolved);
        })
        .map((specifier) => `${relative(APPLICATION_ROOT, file)} -> ${specifier}`),
    );

    expect(violations).toEqual([]);
  });

  it('does not import React, React Native, Expo, AsyncStorage, infrastructure, or presentation', () => {
    const forbidden = [
      /^react$/,
      /^react-dom$/,
      /^react-native($|\/)/,
      /^expo($|\/)/,
      /^@react-native-async-storage($|\/)/,
      /^@\/infrastructure($|\/)/,
      /^@\/presentation($|\/)/,
      /^@\/app($|\/)/,
    ];

    const violations = files.flatMap((file) =>
      importSpecifiers(readFileSync(file, 'utf8'))
        .filter((specifier) => forbidden.some((pattern) => pattern.test(specifier)))
        .map((specifier) => `${relative(APPLICATION_ROOT, file)} -> ${specifier}`),
    );

    expect(violations).toEqual([]);
  });
});
