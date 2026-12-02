import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

import { bundleComponents, type BundleResult } from '../../design-system/build';

const ROOT = resolve(import.meta.dirname, '../..');
const BUILD_TIMEOUT_MS = 60_000;

describe('design-system bundle', () => {
  let outDir: string;
  let result: BundleResult;

  beforeAll(async () => {
    outDir = mkdtempSync(join(tmpdir(), 'design-system-'));
    result = await bundleComponents({ root: ROOT, outDir });
  }, BUILD_TIMEOUT_MS);

  it('writes one ESM file', () => {
    expect(existsSync(join(outDir, 'index.js'))).toBe(true);
    expect(readFileSync(join(outDir, 'index.js'), 'utf8')).toMatch(/export\s*\{/);
  });

  it('exports each shared component and primitive by name', () => {
    for (const name of ['Bars', 'Ring', 'CountUp', 'HealthChip', 'Button', 'Card', 'Dialog', 'Tabs', 'cn']) {
      expect(result.exports).toContain(name);
    }
  });

  it('leaves React and React DOM out of the bundle', () => {
    expect(result.inputs.filter((input) => /node_modules\/(\.pnpm\/)?react(-dom)?[@/]/.test(input))).toEqual(
      [],
    );
    expect(readFileSync(join(outDir, 'index.js'), 'utf8')).toMatch(/from\s*"react(\/jsx-runtime)?"/);
  });

  it('keeps Next.js, Clerk and the mocks out of the bundle', () => {
    expect(result.inputs.filter((input) => /next\/|@clerk|src\/mocks/.test(input))).toEqual([]);
  });
});
