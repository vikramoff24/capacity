import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

import { hashFiles, hashTokens, listFiles, repoHashes } from '../../scripts/design-sync/hash';

let root: string;

const write = (path: string, content: string): void => {
  const full = join(root, path);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, content);
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'hash-'));
  write('a.ts', 'a');
  write('b/c.ts', 'c');
});

describe('hashFiles', () => {
  it('is a sha256 hex digest', () => {
    expect(hashFiles(['a.ts'], root)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is stable across path order', () => {
    expect(hashFiles(['a.ts', 'b/c.ts'], root)).toBe(hashFiles(['b/c.ts', 'a.ts'], root));
  });

  it('accepts absolute paths and hashes them by their relative path', () => {
    expect(hashFiles([join(root, 'a.ts')], root)).toBe(hashFiles(['a.ts'], root));
  });

  it('changes when any file content changes', () => {
    const before = hashFiles(['a.ts', 'b/c.ts'], root);
    write('b/c.ts', 'changed');
    expect(hashFiles(['a.ts', 'b/c.ts'], root)).not.toBe(before);
  });

  it('changes when a file is renamed', () => {
    const before = hashFiles(['a.ts'], root);
    write('z.ts', 'a');
    expect(hashFiles(['z.ts'], root)).not.toBe(before);
  });

  it('does not confuse content moving across a file boundary', () => {
    write('x', 'ab');
    write('y', '');
    const before = hashFiles(['x', 'y'], root);
    write('x', 'a');
    write('y', 'b');
    expect(hashFiles(['x', 'y'], root)).not.toBe(before);
  });
});

describe('hashTokens', () => {
  it('ignores key order and formatting', () => {
    expect(hashTokens('{"a":1,"b":{"c":2,"d":[1,2]}}')).toBe(
      hashTokens('{\n  "b": { "d": [1, 2], "c": 2 },\n  "a": 1\n}\n'),
    );
  });

  it('changes when a value changes', () => {
    expect(hashTokens('{"a":1}')).not.toBe(hashTokens('{"a":2}'));
  });
});

describe('listFiles and repoHashes', () => {
  beforeEach(() => {
    write('design/tokens.json', '{"color":{}}');
    write('src/components/ring.tsx', 'ring');
    write('src/components/ui/button.tsx', 'button');
    write('design-system/index.ts', 'index');
    write('design-system/dist/bundle.js', 'built');
  });

  it('lists files recursively, relative and sorted, skipping build output', () => {
    expect(listFiles(['src/components', 'design-system'], root)).toEqual([
      'design-system/index.ts',
      'src/components/ring.tsx',
      'src/components/ui/button.tsx',
    ]);
  });

  it('skips a directory that does not exist', () => {
    expect(listFiles(['missing'], root)).toEqual([]);
  });

  it('ignores the build output when hashing components', () => {
    const before = repoHashes(root);
    write('design-system/dist/bundle.js', 'rebuilt');
    expect(repoHashes(root)).toEqual(before);
  });

  it('hashes tokens and components separately', () => {
    const before = repoHashes(root);
    write('src/components/ring.tsx', 'ring 2');
    const after = repoHashes(root);
    expect(after.tokensHash).toBe(before.tokensHash);
    expect(after.componentsHash).not.toBe(before.componentsHash);
  });
});
