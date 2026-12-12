import { readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';

const PROJECT_ROOT = process.cwd();
const SRC_ROOT = join(PROJECT_ROOT, 'src');
const IMPORT_PATTERN =
  /(?:\bfrom\s+|\bimport\s+|\bimport\s*\(\s*|\brequire\s*\(\s*)['"]([^'"]+)['"]/g;

export interface ForbiddenImportRules {
  readonly packages?: readonly RegExp[];
  readonly paths?: readonly string[];
}

export function listSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      return listSourceFiles(fullPath);
    }
    return ['.ts', '.tsx'].includes(extname(entry.name)) ? [fullPath] : [];
  });
}

function resolveSourcePath(file: string, specifier: string): string | null {
  if (specifier.startsWith('@/')) {
    return resolve(SRC_ROOT, specifier.slice(2)).replace(/\.tsx?$/, '');
  }
  if (specifier.startsWith('.')) {
    return resolve(dirname(file), specifier).replace(/\.tsx?$/, '');
  }
  return null;
}

function isUnderPath(resolvedPath: string, targetPath: string): boolean {
  return resolvedPath === targetPath || resolvedPath.startsWith(`${targetPath}${sep}`);
}

/**
 * Every `file -> specifier` in `root` whose import specifier matches a forbidden
 * package pattern or resolves into a forbidden project-relative path prefix.
 */
export function forbiddenImports(root: string, rules: ForbiddenImportRules): string[] {
  const forbiddenPackages = rules.packages ?? [];
  const forbiddenPaths = (rules.paths ?? []).map((p) => resolve(PROJECT_ROOT, p));

  return listSourceFiles(root).flatMap((file) =>
    Array.from(readFileSync(file, 'utf8').matchAll(IMPORT_PATTERN), (match) => match[1])
      .filter((specifier) => {
        if (forbiddenPackages.some((pattern) => pattern.test(specifier))) {
          return true;
        }
        if (forbiddenPaths.length === 0) {
          return false;
        }
        const resolved = resolveSourcePath(file, specifier);
        return resolved !== null && forbiddenPaths.some((target) => isUnderPath(resolved, target));
      })
      .map((specifier) => `${relative(root, file)} -> ${specifier}`),
  );
}
