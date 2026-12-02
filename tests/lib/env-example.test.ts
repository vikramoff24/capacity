import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8');

/** Variable names assigned in a dotenv file (`NAME=value`), ignoring comments and blank lines. */
function dotenvKeys(text: string): string[] {
  return text
    .split('\n')
    .map((line) => /^([A-Z][A-Z0-9_]*)=/.exec(line.trim())?.[1])
    .filter((key): key is string => key !== undefined);
}

/** Variable names declared in the `server` and `client` schemas of src/env.ts. */
function envSchemaKeys(source: string): string[] {
  const block = (name: string) => {
    const match = new RegExp(`\\n {2}${name}: \\{\\n([\\s\\S]*?)\\n {2}\\},`).exec(source);
    if (!match?.[1]) throw new Error(`No ${name} block in src/env.ts`);
    return [...match[1].matchAll(/^ {4}([A-Z][A-Z0-9_]*):/gm)].map((m) => m[1] as string);
  };
  return [...block('server'), ...block('client')];
}

describe('.env.example and src/env.ts', () => {
  const example = dotenvKeys(read('.env.example'));
  const schema = envSchemaKeys(read('src/env.ts'));

  it('list exactly the same variables', () => {
    expect([...example].sort()).toEqual([...schema].sort());
  });

  it('list each variable once', () => {
    expect(new Set(example).size).toBe(example.length);
  });

  it('parses both files', () => {
    expect(schema).toContain('CRON_SECRET');
    expect(schema).toContain('NEXT_PUBLIC_APP_MODE');
    expect(dotenvKeys('# A=1\n\nB=2\n  C=\nlower=1')).toEqual(['B', 'C']);
  });
});
