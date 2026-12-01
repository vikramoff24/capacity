import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

import { checkProgress, parsePrePushInput, PROGRESS_MESSAGE } from '../../scripts/check-progress';

const ZERO = '0000000000000000000000000000000000000000';

let repo: string;
let base: string;

const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();

function commitFiles(files: string[], message: string): string {
  for (const file of files) {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), `${message}\n`);
  }
  git('add', '-A');
  git('commit', '-q', '-m', message);
  return git('rev-parse', 'HEAD');
}

const check = (localSha: string) => checkProgress({ cwd: repo, updates: [{ localSha, remoteSha: base }] });

describe('check-progress', () => {
  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'check-progress-'));
    git('init', '-q');
    git('config', 'user.email', 'test@example.com');
    git('config', 'user.name', 'Test');
    git('config', 'commit.gpgsign', 'false');
    // A throwaway repo: point hooks at an empty folder so no global hooks run.
    mkdirSync(join(repo, '.no-hooks'));
    git('config', 'core.hooksPath', '.no-hooks');
    base = commitFiles(['README.md'], 'chore: base');
  });

  it('rejects a push that changes src/ without updating status.md', () => {
    const head = commitFiles(['src/engine/load.ts'], 'feat: load');
    expect(check(head)).toEqual({ ok: false, message: PROGRESS_MESSAGE });
  });

  it('accepts a push that changes src/ and updates status.md in any pushed commit', () => {
    commitFiles(['scripts/tool.ts'], 'feat: tool');
    const head = commitFiles(['docs/progress/status.md'], 'docs(progress): update');
    expect(check(head)).toEqual({ ok: true });
  });

  it('accepts a docs-only push', () => {
    const head = commitFiles(['docs/contributing.md'], 'docs: contributing');
    expect(check(head)).toEqual({ ok: true });
  });

  it('checks every commit of a new branch that is not on a remote', () => {
    const head = commitFiles(['drizzle/0001_x.sql'], 'feat: migration');
    expect(checkProgress({ cwd: repo, updates: [{ localSha: head, remoteSha: ZERO }] }).ok).toBe(false);
  });

  it('parses pre-push input and skips branch deletions', () => {
    const input = `refs/heads/a 1111 refs/heads/a 2222\nrefs/heads/b ${ZERO} refs/heads/b 3333\n`;
    expect(parsePrePushInput(input)).toEqual([{ localSha: '1111', remoteSha: '2222' }]);
  });
});
