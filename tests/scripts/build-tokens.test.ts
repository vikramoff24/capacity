import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { generateTokens, writeTokens } from '../../scripts/build-tokens';

const twoColourTokens = {
  color: {
    background: { light: '#F3F0E6', dark: '#121110' },
    foreground: { light: '#1B1A17', dark: '#F3EFE4' },
  },
  motion: { 'duration-fast': 150, 'duration-base': 300, 'duration-slow': 600, 'ease-out': 'ease-out' },
};

describe('build-tokens', () => {
  it('writes light colours to :root and dark colours to .dark', () => {
    const { css } = generateTokens(twoColourTokens);
    expect(css).toMatch(/:root \{[^}]*--background: #F3F0E6;/);
    expect(css).toMatch(/\.dark \{[^}]*--background: #121110;/);
    expect(css).toMatch(/\.dark \{[^}]*--foreground: #F3EFE4;/);
  });

  it('exports motion durations as typed constants', () => {
    const { ts } = generateTokens(twoColourTokens);
    expect(ts).toContain('export const DURATION_BASE = 300;');
    expect(ts).toContain("export const EASE_OUT = 'ease-out';");
  });

  it('registers breakpoints as Tailwind theme breakpoints and constants', () => {
    const { css, ts } = generateTokens({ ...twoColourTokens, breakpoint: { app: '820px' } });
    expect(css).toMatch(/@theme \{\s*--breakpoint-app: 820px;\s*\}/);
    expect(ts).toContain("export const BREAKPOINT_APP = '820px';");
  });

  it('omits the theme block when there are no breakpoints', () => {
    expect(generateTokens(twoColourTokens).css).not.toContain('@theme');
  });

  it('marks both outputs as generated', () => {
    const { css, ts } = generateTokens(twoColourTokens);
    expect(css).toContain('do not edit');
    expect(ts).toContain('do not edit');
  });

  it('produces identical output when run twice', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokens-'));
    const paths = {
      tokensPath: join(dir, 'tokens.json'),
      cssPath: join(dir, 'tokens.generated.css'),
      tsPath: join(dir, 'tokens.generated.ts'),
    };
    writeFileSync(paths.tokensPath, JSON.stringify(twoColourTokens));
    writeTokens(paths);
    const first = [readFileSync(paths.cssPath, 'utf8'), readFileSync(paths.tsPath, 'utf8')];
    writeTokens(paths);
    const second = [readFileSync(paths.cssPath, 'utf8'), readFileSync(paths.tsPath, 'utf8')];
    expect(second).toEqual(first);
  });

  it('rejects a tokens file with an invalid shape', () => {
    expect(() => generateTokens({ color: { background: '#fff' } })).toThrow();
  });
});
