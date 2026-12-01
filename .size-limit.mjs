/**
 * size-limit config (the tool requires this file name): first-load JS per app route, gzipped, from Next's
 * build manifest = every layout above the page + the page itself. Budget: docs/engineering-standards.md § 5.
 */
import { readFileSync } from 'node:fs';

const MANIFEST = '.next/app-build-manifest.json';
const FIRST_LOAD_LIMIT = '200 KB';

const { pages } = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const dirOf = (entry) => entry.replace(/\/(page|layout)$/, '') || '/';
const escapeGlob = (path) => path.replace(/([[\]()])/g, '\\$1');
const layouts = Object.keys(pages).filter((entry) => entry.endsWith('/layout'));

const firstLoadFiles = (pageEntry) => {
  const dir = dirOf(pageEntry);
  const above = layouts.filter(
    (layout) => dirOf(layout) === '/' || `${dir}/`.startsWith(`${dirOf(layout)}/`),
  );
  const files = [...above, pageEntry].flatMap((entry) => pages[entry]);
  return [...new Set(files)]
    .filter((file) => file.endsWith('.js'))
    .map((file) => escapeGlob(`.next/${file}`));
};

export default Object.keys(pages)
  .filter((entry) => entry.endsWith('/page'))
  .map((entry) => ({
    name: `First-load JS ${dirOf(entry)}`,
    path: firstLoadFiles(entry),
    limit: FIRST_LOAD_LIMIT,
    gzip: true,
  }));
