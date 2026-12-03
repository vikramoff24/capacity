import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  CANVAS_SCREENS,
  discoverRoutes,
  fileName,
  PORT,
  screensFor,
} from '../../scripts/design-sync/screenshots';

describe('screenshots', () => {
  it('runs on its own port', () => {
    expect(PORT).toBe(3400);
  });

  it('finds the (app) routes, skipping dynamic segments', () => {
    const root = mkdtempSync(join(tmpdir(), 'routes-'));
    for (const page of ['page.tsx', 'work/page.tsx', 'settings/imports/page.tsx', 'people/[id]/page.tsx']) {
      const full = join(root, 'src/app/(app)', page);
      mkdirSync(join(full, '..'), { recursive: true });
      writeFileSync(full, '');
    }
    writeFileSync(join(root, 'src/app/(app)/layout.tsx'), '');
    expect(discoverRoutes(root)).toEqual(['/', '/settings/imports', '/work']);
  });

  it('lists the canvas screens first and names other routes after their path', () => {
    const screens = screensFor(['/', '/work', '/settings/imports']);
    expect(screens.slice(0, CANVAS_SCREENS.length)).toEqual(CANVAS_SCREENS);
    expect(screens.at(-1)).toEqual({ name: 'settings-imports', path: '/settings/imports' });
    expect(screens).toHaveLength(CANVAS_SCREENS.length + 1);
  });

  it('names files <screen>-<width>-<theme>.png', () => {
    expect(fileName({ name: 'work-items', path: '/work' }, 390, 'dark')).toBe('work-items-390-dark.png');
  });

  it('finds the routes the app has today', () => {
    expect(discoverRoutes(process.cwd())).toEqual(
      expect.arrayContaining(['/', '/people', '/timeline', '/work']),
    );
  });
});
