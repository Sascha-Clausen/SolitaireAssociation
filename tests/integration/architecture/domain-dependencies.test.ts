import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const DOMAIN_ROOT = join(process.cwd(), 'src', 'domain');
const IMPORT_PATTERN = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]([^'"]+)['"]/g;

const FORBIDDEN_IMPORTS = [
  /^react$/,
  /^react-dom$/,
  /^react-native($|\/)/,
  /^expo($|\/)/,
  /^@react-native-async-storage($|\/)/,
  /^@\/infrastructure($|\/)/,
  /^@\/presentation($|\/)/,
  /^@\/application($|\/)/,
];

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

describe('domain architecture', () => {
  const files = listSourceFiles(DOMAIN_ROOT);

  it('finds the domain source files', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it('imports only other domain modules through relative paths', () => {
    const violations = files.flatMap((file) =>
      importSpecifiers(readFileSync(file, 'utf8'))
        .filter((specifier) => !specifier.startsWith('.'))
        .map((specifier) => `${relative(DOMAIN_ROOT, file)} -> ${specifier}`),
    );

    expect(violations).toEqual([]);
  });

  it('does not import React, React Native, Expo, AsyncStorage, or outer layers', () => {
    const violations = files.flatMap((file) =>
      importSpecifiers(readFileSync(file, 'utf8'))
        .filter((specifier) => FORBIDDEN_IMPORTS.some((forbidden) => forbidden.test(specifier)))
        .map((specifier) => `${relative(DOMAIN_ROOT, file)} -> ${specifier}`),
    );

    expect(violations).toEqual([]);
  });
});
