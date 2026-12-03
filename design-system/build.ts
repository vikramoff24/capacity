/**
 * `pnpm design-system:build`: builds the canvas Design System's files into design-system/dist/ (plan Task 18).
 *   index.js    one ESM browser bundle of design-system/index.ts; React and React DOM are external
 *   index.css   Tailwind + tokens + the utilities the components use (light on :root, dark on .dark)
 *   tokens.json a copy of design/tokens.json
 *   README.md   a copy of design-system/README.md
 * The bundle format is an assumption; see design-system/README.md, "Bundle format".
 */
import tailwind from '@tailwindcss/postcss';
import { build, type Metafile } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import postcss from 'postcss';

/** Provided by the page that loads the bundle, so the canvas and the components share one React. */
export const EXTERNAL_MODULES = ['react', 'react/*', 'react-dom', 'react-dom/*'];

export interface DesignSystemPaths {
  root: string;
  outDir: string;
}

export interface BundleResult {
  /** Names the bundle exports. */
  exports: string[];
  /** Every source file inside the bundle, relative to the root. */
  inputs: string[];
}

export async function bundleComponents({ root, outDir }: DesignSystemPaths): Promise<BundleResult> {
  const result = await build({
    absWorkingDir: root,
    entryPoints: ['design-system/index.ts'],
    outfile: join(outDir, 'index.js'),
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    jsx: 'automatic',
    minify: true,
    sourcemap: false,
    external: EXTERNAL_MODULES,
    define: { 'process.env.NODE_ENV': '"production"' },
    tsconfig: join(root, 'tsconfig.json'),
    // The 'use client' directives only mean something to Next.js.
    logOverride: { 'module-level-directive': 'silent' },
    metafile: true,
    logLevel: 'warning',
  });
  return summarise(result.metafile);
}

function summarise(metafile: Metafile): BundleResult {
  const output = Object.values(metafile.outputs).find((out) => out.entryPoint !== undefined);
  return { exports: [...(output?.exports ?? [])].sort(), inputs: Object.keys(metafile.inputs).sort() };
}

export async function buildStyles({ root, outDir }: DesignSystemPaths): Promise<void> {
  const from = join(root, 'design-system/styles.css');
  const to = join(outDir, 'index.css');
  const plugin = tailwind({ base: join(root, 'design-system'), optimize: { minify: true } });
  const result = await postcss([plugin]).process(readFileSync(from, 'utf8'), { from, to });
  writeFileSync(to, result.css);
}

export async function buildDesignSystem(paths: DesignSystemPaths): Promise<BundleResult> {
  rmSync(paths.outDir, { recursive: true, force: true });
  mkdirSync(paths.outDir, { recursive: true });
  const bundle = await bundleComponents(paths);
  await buildStyles(paths);
  copyFileSync(join(paths.root, 'design/tokens.json'), join(paths.outDir, 'tokens.json'));
  copyFileSync(join(paths.root, 'design-system/README.md'), join(paths.outDir, 'README.md'));
  return bundle;
}

const ROOT = resolve(import.meta.dirname, '..');

async function main(): Promise<void> {
  const outDir = join(ROOT, 'design-system/dist');
  const { exports } = await buildDesignSystem({ root: ROOT, outDir });
  process.stdout.write(`design-system/dist: ${exports.length} exports\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
    process.exitCode = 1;
  });
}
