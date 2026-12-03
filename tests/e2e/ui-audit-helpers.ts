/**
 * Layout checks for the UI audit (tests/e2e/ui-audit.spec.ts). Each check runs in the page and returns a list
 * of human-readable problems; an empty list means the check passed.
 */
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

export type Theme = 'light' | 'dark';

export interface Viewport {
  name: string;
  width: number;
  height: number;
}

export const AUDIT_VIEWPORTS: Viewport[] = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'phone', width: 390, height: 844 },
];

export const AUDIT_THEMES: Theme[] = ['light', 'dark'];

/** next-themes keeps the choice in localStorage['theme'] and puts the class on <html> (src/app/layout.tsx). */
export async function setTheme(page: Page, theme: Theme) {
  // Reduced motion so screenshots and measurements see final layouts, not entrance animations.
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await page.addInitScript((value) => {
    try {
      window.localStorage.setItem('theme', value);
      window.localStorage.removeItem('cp-mock-scenario');
    } catch {
      // Storage blocked: the emulated colour scheme still selects the theme.
    }
  }, theme);
}

/**
 * The in-page probes, as plain JavaScript source: they run inside the browser, where the test's own modules
 * (and the transpiler's helpers) don't exist. Each returns a list of human-readable problems.
 */
const PROBES = String.raw`(() => {
  const IGNORED = 'nextjs-portal, [data-sonner-toaster], .sr-only, [inert], [aria-hidden="true"]';
  const CONTROLS = 'a[href], button, [role="button"], input:not([type="hidden"]), select, textarea, [role="tab"]';
  const TARGETS = 'a[href], button, [role="button"], [role="tab"], select, input[type="checkbox"], input[type="radio"]';

  const describe = (el) => {
    const tag = el.tagName.toLowerCase();
    const label = el.getAttribute('aria-label') || (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    const cls = (typeof el.className === 'string' ? el.className : '').split(' ').filter(Boolean).slice(0, 2).join('.');
    return tag + (cls ? '.' + cls : '') + (label ? ' "' + label + '"' : '');
  };
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0';
  };
  const inFixed = (el) => {
    for (let n = el; n; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') return true;
    return false;
  };
  const inViewport = (r) => r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  const hasOwnText = (el) =>
    Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent || '').trim());

  // Text wider than its box (or taller, when clipped), unless it scrolls or is an ellipsis with a title.
  const clipped = () => {
    const problems = [];
    for (const el of document.body.querySelectorAll('*')) {
      // aria-hidden text still shows, so it is checked too.
      if (el.closest('svg, script, style, nextjs-portal, [data-sonner-toaster], .sr-only') || !hasOwnText(el)) continue;
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (s.display === 'none' || s.display === 'inline' || s.visibility === 'hidden') continue;
      if (r.width <= 1 || r.height <= 1) continue; // visually hidden (sr-only at some widths)
      const wide = el.scrollWidth > el.clientWidth + 1 && !['auto', 'scroll'].includes(s.overflowX);
      const clipsY = s.overflowY === 'hidden' || s.overflowY === 'clip';
      const tall = clipsY && el.scrollHeight > el.clientHeight + 2 && s.webkitLineClamp === 'none';
      if (!wide && !tall) continue;
      const ellipsis = s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none';
      if (ellipsis && el.closest('[title]')) continue;
      const size = wide
        ? 'scrollWidth ' + el.scrollWidth + ' > clientWidth ' + el.clientWidth
        : 'scrollHeight ' + el.scrollHeight + ' > clientHeight ' + el.clientHeight;
      problems.push(describe(el) + ' ' + size + (ellipsis ? ' (ellipsis without title)' : ''));
    }
    return problems;
  };

  // Controls overlapping each other (fixed bars excepted: content scrolls under them), and, with hitTest,
  // controls whose centre is covered by a fixed element (the Mock data pill, the bottom nav).
  const overlap = (hitTest) => {
    const problems = new Set();
    // With a modal open, only its own controls can be reached.
    const modal = document.querySelector('[role="dialog"][aria-modal="true"], [role="dialog"][data-state="open"]');
    const items = Array.from(document.querySelectorAll(CONTROLS))
      .filter((el) => !el.closest(IGNORED) && shown(el) && (!modal || modal.contains(el)))
      .map((el) => ({ el, r: el.getBoundingClientRect(), fixed: inFixed(el) }));
    items.forEach((a, i) => {
      for (const b of items.slice(i + 1)) {
        if (a.el.contains(b.el) || b.el.contains(a.el) || a.fixed !== b.fixed) continue;
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (w > 2 && h > 2 && inViewport(a.r) && inViewport(b.r)) {
          problems.add(describe(a.el) + ' overlaps ' + describe(b.el) + ' (' + Math.round(w) + '×' + Math.round(h) + ')');
        }
      }
    });
    for (const { el, r, fixed } of hitTest ? items : []) {
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (fixed || x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      const hit = document.elementFromPoint(x, y);
      if (!hit || el.contains(hit) || hit.contains(el)) continue;
      const cover = hit.closest(CONTROLS) || hit;
      if (inFixed(cover)) problems.add(describe(el) + ' is covered by ' + describe(cover));
    }
    return Array.from(problems);
  };

  // Buttons and links under 44×44; inline links in prose are exempt.
  const touch = () =>
    Array.from(document.querySelectorAll(TARGETS))
      .filter((el) => !el.closest(IGNORED + ', p') && shown(el))
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 43.5 || r.height < 43.5)
      .map(({ el, r }) => describe(el) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));

  window.__qaProbes = { clipped, overlap, touch };
})()`;

type ProbeName = 'clipped' | 'overlap' | 'touch';

async function probe(page: Page, name: ProbeName, arg?: boolean): Promise<string[]> {
  await page.evaluate(PROBES);
  return page.evaluate(
    ([probeName, probeArg]) => {
      const probes = (window as unknown as { __qaProbes: Record<ProbeName, (a?: boolean) => string[]> })
        .__qaProbes;
      return probes[probeName](probeArg);
    },
    [name, arg] as const,
  );
}

export async function horizontalScroll(page: Page): Promise<string[]> {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  return scrollWidth > innerWidth ? [`page scrollWidth ${scrollWidth} > innerWidth ${innerWidth}`] : [];
}

/** Text that doesn't fit its box, unless it scrolls on purpose or is an ellipsis with a `title`. */
export const clippedText = (page: Page) => probe(page, 'clipped');

/**
 * Interactive elements that overlap each other; with `hitTest`, also ones covered at their centre by a fixed
 * element (the Mock data pill, the bottom nav). Run it at the top of the page, and with `hitTest` at the bottom.
 */
export const overlappingInteractive = (page: Page, hitTest: boolean) => probe(page, 'overlap', hitTest);

/** Buttons and links smaller than 44×44 (docs/react-coding-standards.md § 8). */
export const smallTouchTargets = (page: Page) => probe(page, 'touch');

const BLOCKING_IMPACTS = new Set(['serious', 'critical']);

export async function axeBlocking(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).exclude('nextjs-portal').analyze();
  return violations
    .filter((v) => v.impact && BLOCKING_IMPACTS.has(v.impact))
    .map(
      (v) =>
        `${v.id} (${v.impact}): ${v.nodes
          .slice(0, 4)
          .map((n) => n.target.join(' '))
          .join(' | ')}`,
    );
}

/** Top nav shown and bottom nav hidden at desktop widths; the reverse on phones. */
export async function navPlacement(page: Page, phone: boolean): Promise<string[]> {
  const state = await page.evaluate(() =>
    Array.from(document.querySelectorAll('nav[aria-label="Main"]')).map((nav) => {
      const fixed = getComputedStyle(nav).position === 'fixed';
      const r = nav.getBoundingClientRect();
      return { fixed, shown: r.width > 0 && r.height > 0 && getComputedStyle(nav).display !== 'none' };
    }),
  );
  const top = state.find((n) => !n.fixed);
  const bottom = state.find((n) => n.fixed);
  const problems: string[] = [];
  if (!top || !bottom) problems.push(`expected a top and a bottom "Main" nav, found ${state.length}`);
  if (top && top.shown === phone) problems.push(`top nav ${top.shown ? 'shown' : 'hidden'}`);
  if (bottom && bottom.shown !== phone) problems.push(`bottom nav ${bottom.shown ? 'shown' : 'hidden'}`);
  return problems;
}
