/**
 * Generates src/styles/tokens.generated.css and src/lib/tokens.generated.ts from design/tokens.json.
 * `pnpm tokens` writes them; `pnpm tokens:check` fails when they are out of date.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';

const themedSchema = z.object({ light: z.string(), dark: z.string() });
const scalarSchema = z.union([z.string(), z.number()]);

const tokensSchema = z.object({
  color: z.record(z.string(), themedSchema),
  shadow: z.record(z.string(), themedSchema).optional(),
  radius: z.record(z.string(), z.string()).optional(),
  space: z.record(z.string(), z.string()).optional(),
  font: z.record(z.string(), z.union([scalarSchema, z.array(z.number())])).optional(),
  motion: z.record(z.string(), scalarSchema).optional(),
  breakpoint: z.record(z.string(), z.string()).optional(),
});

type Tokens = z.infer<typeof tokensSchema>;
type Theme = 'light' | 'dark';

export interface TokenPaths {
  tokensPath: string;
  cssPath: string;
  tsPath: string;
}

const HEADER =
  'Generated from design/tokens.json by scripts/build-tokens.ts — do not edit. Run `pnpm tokens`.';
const MS_SUFFIX_KEYS = /^duration-/;
const INDENT = '  ';

const toConstName = (key: string): string => key.toUpperCase().replace(/-/g, '_');

const sortedEntries = <T>(record: Record<string, T> | undefined): [string, T][] =>
  Object.entries(record ?? {}).sort(([a], [b]) => a.localeCompare(b));

function themedLines(tokens: Tokens, theme: Theme): string[] {
  const colours = sortedEntries(tokens.color).map(([key, value]) => `--${key}: ${value[theme]};`);
  const shadows = sortedEntries(tokens.shadow).map(
    ([key, value]) => `--token-shadow-${key}: ${value[theme]};`,
  );
  return [...colours, ...shadows];
}

function scalarLines(tokens: Tokens): string[] {
  const groups = { radius: tokens.radius, space: tokens.space, breakpoint: tokens.breakpoint };
  const fromGroups = Object.entries(groups).flatMap(([group, record]) =>
    sortedEntries(record).map(([key, value]) => `--token-${group}-${key}: ${value};`),
  );
  const motion = sortedEntries(tokens.motion).map(([key, value]) => {
    const unit = MS_SUFFIX_KEYS.test(key) && typeof value === 'number' ? 'ms' : '';
    return `--token-motion-${key}: ${value}${unit};`;
  });
  const font = sortedEntries(tokens.font)
    .filter(([, value]) => !Array.isArray(value))
    .map(([key, value]) => `--token-font-${key}: ${String(value)};`);
  return [...fromGroups, ...motion, ...font];
}

const block = (selector: string, lines: string[]): string =>
  `${selector} {\n${lines.map((line) => INDENT + line).join('\n')}\n}\n`;

/** Tailwind needs breakpoints as literal values in `@theme` (media queries can't read var()). */
function themeBlock(tokens: Tokens): string[] {
  const lines = sortedEntries(tokens.breakpoint).map(([key, value]) => `--breakpoint-${key}: ${value};`);
  return lines.length > 0 ? [block('@theme', lines)] : [];
}

function buildCss(tokens: Tokens): string {
  return [
    `/* ${HEADER} */\n`,
    block(':root', [...themedLines(tokens, 'light'), ...scalarLines(tokens)]),
    block('.dark', themedLines(tokens, 'dark')),
    ...themeBlock(tokens),
  ].join('\n');
}

const literal = (value: unknown): string =>
  typeof value === 'string' ? `'${value}'` : JSON.stringify(value);

function constLines(prefix: string, record: Record<string, unknown> | undefined): string[] {
  return sortedEntries(record).map(
    ([key, value]) =>
      `export const ${toConstName(prefix + key)} = ${literal(value)}${Array.isArray(value) ? ' as const' : ''};`,
  );
}

function buildTs(tokens: Tokens): string {
  const colours = sortedEntries(tokens.color).map(
    ([key, value]) => `${INDENT}'${key}': { light: '${value.light}', dark: '${value.dark}' },`,
  );
  return [
    `// ${HEADER}`,
    '',
    ...constLines('', tokens.motion),
    ...constLines('radius-', tokens.radius),
    ...constLines('space-', tokens.space),
    ...constLines('font-', tokens.font),
    ...constLines('breakpoint-', tokens.breakpoint),
    '',
    'export const COLORS = {',
    ...colours,
    '} as const;',
    '',
  ].join('\n');
}

/** Returns the generated CSS and TypeScript for a parsed tokens object (throws on an invalid shape). */
export function generateTokens(input: unknown): { css: string; ts: string } {
  const tokens = tokensSchema.parse(input);
  return { css: buildCss(tokens), ts: buildTs(tokens) };
}

const readGenerated = (paths: TokenPaths) =>
  generateTokens(JSON.parse(readFileSync(paths.tokensPath, 'utf8')));

/** Writes both generated files from the tokens file. */
export function writeTokens(paths: TokenPaths): void {
  const { css, ts } = readGenerated(paths);
  writeFileSync(paths.cssPath, css);
  writeFileSync(paths.tsPath, ts);
}

const readOrEmpty = (path: string): string => {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return '';
  }
};

/** Returns the generated files that differ from what the tokens file would produce. */
export function staleTokenFiles(paths: TokenPaths): string[] {
  const { css, ts } = readGenerated(paths);
  return [
    readOrEmpty(paths.cssPath) === css ? null : paths.cssPath,
    readOrEmpty(paths.tsPath) === ts ? null : paths.tsPath,
  ].filter((path): path is string => path !== null);
}

const ROOT = resolve(import.meta.dirname, '..');
const DEFAULT_PATHS: TokenPaths = {
  tokensPath: resolve(ROOT, 'design/tokens.json'),
  cssPath: resolve(ROOT, 'src/styles/tokens.generated.css'),
  tsPath: resolve(ROOT, 'src/lib/tokens.generated.ts'),
};

function main(): void {
  if (!process.argv.includes('--check')) {
    writeTokens(DEFAULT_PATHS);
    return;
  }
  const stale = staleTokenFiles(DEFAULT_PATHS);
  if (stale.length > 0) {
    process.stderr.write(`Design tokens are out of date: ${stale.join(', ')}. Run \`pnpm tokens\`.\n`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
