/**
 * Hashes for the design ↔ code sync (plan Task 18): the tokens hash and the components hash recorded in
 * design/sync-state.json, compared on every sync run to decide what to publish.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';

export const TOKENS_PATH = 'design/tokens.json';
/** Code that shapes the component bundle: the shared components and the bundle's own sources. */
export const COMPONENT_DIRS = ['src/components', 'design-system'];
/** Build output and folders that never count towards the components hash. */
const SKIPPED_DIRS = new Set(['dist', 'node_modules']);
const SKIPPED_FILES = new Set(['.DS_Store']);

const toPosix = (path: string): string => path.split(sep).join('/');

const relativeTo = (root: string, path: string): string =>
  toPosix(isAbsolute(path) ? relative(root, path) : path);

/** sha256 over the sorted relative paths and their contents; each part is length-prefixed so none can blur. */
export function hashFiles(paths: string[], root: string = process.cwd()): string {
  const hash = createHash('sha256');
  const sorted = paths.map((path) => relativeTo(root, path)).sort();
  for (const path of sorted) {
    const content = readFileSync(join(root, path));
    hash.update(`${path.length}:${path}${content.length}:`);
    hash.update(content);
  }
  return hash.digest('hex');
}

const sortKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, inner]) => [key, sortKeys(inner)]),
    );
  }
  return value;
};

/**
 * sha256 of the tokens as canonical JSON (sorted keys, no whitespace), so the repo's design/tokens.json and the
 * Design System's tokens.json hash alike whatever formatting either side writes.
 */
export function hashTokens(json: string): string {
  const parsed: unknown = JSON.parse(json);
  return createHash('sha256')
    .update(JSON.stringify(sortKeys(parsed)))
    .digest('hex');
}

const walk = (root: string, dir: string): string[] =>
  readdirSync(join(root, dir)).flatMap((name) => {
    const path = `${dir}/${name}`;
    if (statSync(join(root, path)).isDirectory()) return SKIPPED_DIRS.has(name) ? [] : walk(root, path);
    return SKIPPED_FILES.has(name) ? [] : [path];
  });

/** Every file under the given folders, relative to `root`, sorted; build output is skipped. */
export function listFiles(dirs: string[], root: string = process.cwd()): string[] {
  return dirs
    .filter((dir) => existsSync(join(root, dir)))
    .flatMap((dir) => walk(root, dir))
    .sort();
}

export interface RepoHashes {
  tokensHash: string;
  componentsHash: string;
}

export function repoHashes(root: string = process.cwd()): RepoHashes {
  return {
    tokensHash: hashTokens(readFileSync(join(root, TOKENS_PATH), 'utf8')),
    componentsHash: hashFiles(listFiles(COMPONENT_DIRS, root), root),
  };
}
