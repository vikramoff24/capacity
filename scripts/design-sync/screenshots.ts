/**
 * `pnpm screenshots`: starts the app in mock mode on port 3400 and saves every (app) screen at desktop and phone
 * size, light and dark, to design/as-built/<screen>-<width>-<theme>.png (plan Task 18). The design-sync skill
 * publishes them as the canvas's "As built" page. Screens that answer 404 (not built yet) are skipped.
 */
import { type Browser, chromium, type Page } from '@playwright/test';
import { type ChildProcess, spawn } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const PORT = 3400;
const BASE_URL = `http://localhost:${PORT}`;
const APP_ROUTES_DIR = 'src/app/(app)';
export const OUT_DIR = 'design/as-built';
/** The mock data's "today" (the same as e2e and the demo). */
const APP_TODAY = '2026-11-10';
const SERVER_START_TIMEOUT_MS = 180_000;
const PAGE_TIMEOUT_MS = 120_000;
const POLL_INTERVAL_MS = 1_000;
/** Lets the last fonts, charts and query results paint once the network is idle. */
const SETTLE_MS = 800;
const HTTP_NOT_FOUND = 404;

export interface Screen {
  /** File-name stem, matching the canvas artboard where there is one (`work-items`). */
  name: string;
  path: string;
}

export const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const;
export const THEMES = ['light', 'dark'] as const;
type Theme = (typeof THEMES)[number];

/** The canvas screens, named like their artboards. */
export const CANVAS_SCREENS: readonly Screen[] = [
  { name: 'overview', path: '/' },
  { name: 'timeline', path: '/timeline' },
  { name: 'people', path: '/people' },
  { name: 'work-items', path: '/work' },
  { name: 'leave', path: '/leave' },
  { name: 'reports', path: '/reports' },
  { name: 'settings', path: '/settings' },
];

/** Route paths of the page.tsx files under src/app/(app), skipping dynamic segments ([id]). */
export function discoverRoutes(root: string): string[] {
  const walk = (dir: string): string[] =>
    readdirSync(join(root, APP_ROUTES_DIR, dir)).flatMap((name) => {
      const rel = dir ? `${dir}/${name}` : name;
      if (statSync(join(root, APP_ROUTES_DIR, rel)).isDirectory())
        return name.startsWith('[') ? [] : walk(rel);
      return name === 'page.tsx' ? [`/${dir}`] : [];
    });
  return walk('').sort();
}

/** The canvas screens, then any other (app) route, named after its path. */
export function screensFor(routes: string[]): Screen[] {
  const known = new Set(CANVAS_SCREENS.map((screen) => screen.path));
  const extra = routes
    .filter((path) => !known.has(path))
    .map((path) => ({ name: path.slice(1).replaceAll('/', '-'), path }));
  return [...CANVAS_SCREENS, ...extra];
}

export const fileName = (screen: Screen, width: number, theme: Theme): string =>
  `${screen.name}-${width}-${theme}.png`;

function startServer(root: string): ChildProcess {
  return spawn('pnpm', ['dev:mock', '--port', String(PORT)], {
    cwd: root,
    env: { ...process.env, APP_TODAY, NEXT_TELEMETRY_DISABLED: '1' },
    stdio: 'ignore',
    detached: true,
  });
}

async function waitForServer(): Promise<void> {
  const deadline = Date.now() + SERVER_START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      await fetch(BASE_URL);
      return;
    } catch {
      await new Promise((done) => setTimeout(done, POLL_INTERVAL_MS));
    }
  }
  throw new Error(`mock server did not start on ${BASE_URL}`);
}

async function capture(page: Page, screen: Screen, file: string): Promise<boolean> {
  const response = await page.goto(`${BASE_URL}${screen.path}`, {
    waitUntil: 'networkidle',
    timeout: PAGE_TIMEOUT_MS,
  });
  if (response?.status() === HTTP_NOT_FOUND) return false;
  // The Next.js dev indicator is not part of the design.
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
  await page.waitForTimeout(SETTLE_MS);
  await page.screenshot({ path: file, fullPage: true });
  return true;
}

interface Run {
  root: string;
  screens: Screen[];
  saved: string[];
  /** Paths that answered 404 once: not built yet, so not asked again. */
  skipped: Set<string>;
}

type Viewport = (typeof VIEWPORTS)[number];

async function captureVariant(browser: Browser, run: Run, variant: { theme: Theme; viewport: Viewport }) {
  const { theme, viewport } = variant;
  // Reduced motion: count-ups, bars and entries show their final state at once.
  const context = await browser.newContext({ viewport, colorScheme: theme, reducedMotion: 'reduce' });
  await context.addInitScript((value) => window.localStorage.setItem('theme', value), theme);
  const page = await context.newPage();
  for (const screen of run.screens.filter((candidate) => !run.skipped.has(candidate.path))) {
    const file = join(run.root, OUT_DIR, fileName(screen, viewport.width, theme));
    if (await capture(page, screen, file)) run.saved.push(file);
    else run.skipped.add(screen.path);
  }
  await context.close();
}

async function captureAll(root: string, screens: Screen[]): Promise<string[]> {
  const browser = await chromium.launch();
  const run: Run = { root, screens, saved: [], skipped: new Set() };
  const variants = THEMES.flatMap((theme) => VIEWPORTS.map((viewport) => ({ theme, viewport })));
  try {
    for (const variant of variants) await captureVariant(browser, run, variant);
  } finally {
    await browser.close();
  }
  return run.saved;
}

function stopServer(server: ChildProcess): void {
  // Negative pid: the whole process group (pnpm, next and its workers).
  if (server.pid !== undefined) process.kill(-server.pid, 'SIGTERM');
}

async function main(): Promise<void> {
  const root = resolve(import.meta.dirname, '../..');
  rmSync(join(root, OUT_DIR), { recursive: true, force: true });
  mkdirSync(join(root, OUT_DIR), { recursive: true });
  const server = startServer(root);
  try {
    await waitForServer();
    const saved = await captureAll(root, screensFor(discoverRoutes(root)));
    process.stdout.write(`${OUT_DIR}: ${saved.length} screenshots\n`);
  } finally {
    stopServer(server);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
    process.exitCode = 1;
  });
}
