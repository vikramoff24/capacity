/**
 * Pre-push gate (`pnpm progress:check`): a push whose commits change code (src/, scripts/, design-system/,
 * drizzle/) must also update docs/progress/status.md, so the next session knows where work stands.
 * Reads git's pre-push input from stdin; without it, checks HEAD against its upstream.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CODE_PATHS = /^(src|scripts|design-system|drizzle)\//;
const STATUS_FILE = 'docs/progress/status.md';
const ZERO_SHA = /^0+$/;
export const PROGRESS_MESSAGE = 'Update docs/progress/status.md (see CLAUDE.md) before pushing.';

export interface PushUpdate {
  localSha: string;
  remoteSha: string;
}

export interface CheckInput {
  cwd: string;
  updates: PushUpdate[];
  /** Remote name; commits already on it are not checked when a new branch is pushed. */
  remote?: string;
}

const git = (cwd: string, args: string[]): string =>
  execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
const lines = (text: string): string[] => text.split('\n').filter(Boolean);

/** Parses git's pre-push stdin (`<local ref> <local sha> <remote ref> <remote sha>` per line); skips deletions. */
export function parsePrePushInput(input: string): PushUpdate[] {
  return lines(input)
    .map((line) => line.trim().split(/\s+/))
    .filter((parts) => parts.length === 4 && !ZERO_SHA.test(parts[1] ?? '0'))
    .map(([, localSha = '', , remoteSha = '']) => ({ localSha, remoteSha }));
}

function commitsToPush(cwd: string, update: PushUpdate, remote: string | undefined): string[] {
  const notOnRemote = ['rev-list', update.localSha, '--not', remote ? `--remotes=${remote}` : '--remotes'];
  if (ZERO_SHA.test(update.remoteSha)) return lines(git(cwd, notOnRemote));
  try {
    return lines(git(cwd, ['rev-list', `${update.remoteSha}..${update.localSha}`]));
  } catch {
    // The remote commit isn't known locally (not fetched): fall back to "not on any remote branch".
    return lines(git(cwd, notOnRemote));
  }
}

const filesInCommit = (cwd: string, sha: string): string[] =>
  lines(git(cwd, ['diff-tree', '--root', '--no-commit-id', '--name-only', '-r', sha]));

/** Returns the files changed by the commits being pushed. */
export function filesToPush({ cwd, updates, remote }: CheckInput): string[] {
  const commits = new Set(updates.flatMap((update) => commitsToPush(cwd, update, remote)));
  return [...new Set([...commits].flatMap((sha) => filesInCommit(cwd, sha)))];
}

/** Fails a push that changes code without touching docs/progress/status.md. */
export function checkProgress(input: CheckInput): { ok: true } | { ok: false; message: string } {
  const files = filesToPush(input);
  const changesCode = files.some((file) => CODE_PATHS.test(file));
  if (changesCode && !files.includes(STATUS_FILE)) return { ok: false, message: PROGRESS_MESSAGE };
  return { ok: true };
}

function updatesFromHead(cwd: string): PushUpdate[] {
  const localSha = git(cwd, ['rev-parse', 'HEAD']);
  try {
    return [{ localSha, remoteSha: git(cwd, ['rev-parse', '@{upstream}']) }];
  } catch {
    return [{ localSha, remoteSha: '0' }];
  }
}

function main(): void {
  const cwd = process.cwd();
  const stdin = process.stdin.isTTY ? '' : readFileSync(0, 'utf8');
  const updates = stdin.trim() ? parsePrePushInput(stdin) : updatesFromHead(cwd);
  const result = checkProgress({ cwd, updates, remote: process.argv[2] });
  if (!result.ok) {
    process.stderr.write(`${result.message}\n`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
