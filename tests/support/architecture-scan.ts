import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const IMPORT_PATTERN = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]([^'"]+)['"]/g;

export function listSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      return listSourceFiles(fullPath);
    }
    return ['.ts', '.tsx'].includes(extname(entry.name)) ? [fullPath] : [];
  });
}

/** Every `file -> specifier` in `root` whose import specifier matches one of the patterns. */
export function forbiddenImports(root: string, forbidden: readonly RegExp[]): string[] {
  return listSourceFiles(root).flatMap((file) =>
    Array.from(readFileSync(file, 'utf8').matchAll(IMPORT_PATTERN), (match) => match[1])
      .filter((specifier) => forbidden.some((pattern) => pattern.test(specifier)))
      .map((specifier) => `${relative(root, file)} -> ${specifier}`),
  );
}
