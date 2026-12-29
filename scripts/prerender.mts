/**
 * Build-time pre-renderer.
 *
 * Every page is React's own output, so the first thing a visitor sees is the finished page and the browser only
 * attaches to it (src/main.tsx). prerender-seo.ts supplies the head tags and the words each page must contain.
 *
 * Writes real, unique, crawlable HTML for:
 *   - the landing page              dist/index.html
 *   - ~45 canonical result pages    dist/results/{slug}/index.html
 *   - the methodology page          dist/methodology/index.html
 *   - brand / category / comparison / shoe pages  dist/<path>/index.html
 * and the supporting files:
 *   - dist/sitemap.xml        only indexable URLs, with honest lastmod dates
 *   - dist/robots.txt
 *   - dist/route-manifest.json  lets the edge Worker answer unknown URLs with a real 404
 *
 * Pages that are not substantial enough to index (thin brand/comparison/shoe
 * pages, long-tail result variants) are still written, with `noindex,follow`,
 * so users and crawlers get a proper page and the raw HTML says so.
 *
 * Run as the second step of `npm run build` (see package.json scripts.build).
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { CANONICAL_SLUGS } from '../src/lib/canonical-slugs';
import { answersFromSlug } from '../src/lib/quiz-data';
import { buildPrerenderedPage, buildLandingPage, buildAllEntityPages, type PrerenderedPage } from '../src/lib/prerender-seo';
import { SHOE_ID_ALIASES } from '../src/lib/shoe-database';
import { allBrandSlugs, allCategorySlugs, allComparisonSlugs, allShoeIds } from '../src/lib/entity-seo';
import { CONTENT_REVISION_DATE, appUrl } from '../src/lib/site-config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, '..');
const DIST = resolve(ROOT, 'dist');

/** Marks a page whose #root holds React's own HTML and for which address, so src/main.tsx hydrates it instead of re-rendering. */
const hydrateAttr = (path: string) => `data-hydrate="/${path}"`;

/** Strip everything page-specific from the Vite-built template; per-page values are injected instead. */
function injectIntoTemplate(template: string, page: PrerenderedPage, hydrate = false): string {
  let html = template;

  html = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name=["']description["'][^>]*>/gi, '')
    .replace(/<meta\s+name=["']robots["'][^>]*>/gi, '')
    .replace(/<meta\s+property=["']og:[^"']+["'][^>]*>/gi, '')
    .replace(/<meta\s+name=["']twitter:[^"']+["'][^>]*>/gi, '')
    .replace(/<link\s+rel=["']canonical["'][^>]*>/gi, '')
    // The template's hreflang pointed every page at the landing page.
    .replace(/<link\s+rel=["']alternate["'][^>]*hreflang[^>]*>/gi, '')
    // Template-level JSON-LD (Organization, WebApplication, Breadcrumb) would be duplicated on every page.
    .replace(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<!--\s*Visible FAQ content remains on-page[\s\S]*?-->/i, '');

  html = html.replace('</head>', `    ${page.headTags}\n  </head>`);

  if (!html.includes('<!--PRERENDER_ROOT-->')) {
    throw new Error('Missing PRERENDER_ROOT marker in index.html');
  }
  // Content goes at a dedicated marker. On pages React rendered itself, the browser hydrates it (src/main.tsx);
  // elsewhere React replaces #root's children on mount. A function replacement keeps "$" in the HTML literal.
  if (hydrate) {
    const rootTag = '<div id="root"><!--PRERENDER_ROOT-->';
    if (!html.includes(rootTag)) throw new Error('index.html: expected <div id="root"><!--PRERENDER_ROOT--> to hydrate');
    html = html.replace(rootTag, () => `<div id="root" ${hydrateAttr(page.path)}>${page.bodyHtml}`);
  } else {
    html = html.replace('<!--PRERENDER_ROOT-->', () => page.bodyHtml);
  }
  // The Worker adds <base href="/shoe-finder/">, so a bare "#part" would lead to the start page: name the page in full.
  html = html.replace('href="#main-content"', () => `href="/${page.path && page.path + '/'}#main-content"`);
  const bare = html.match(/<a\b[^>]*\shref="#[^"]*"/);
  if (bare) throw new Error(`/${page.path}: ${bare[0]} would lead to the start page; use JumpLink`);
  return html;
}

async function writePage(template: string, page: PrerenderedPage, hydrate = false): Promise<void> {
  const html = injectIntoTemplate(template, page, hydrate);
  if (page.path === '') {
    await writeFile(resolve(DIST, 'index.html'), html, 'utf-8');
    return;
  }
  const outDir = resolve(DIST, page.path);
  await mkdir(outDir, { recursive: true });
  await writeFile(resolve(outDir, 'index.html'), html, 'utf-8');
}

/** Text of a piece of HTML, for comparing two versions of the same heading. */
const plain = (html: string) =>
  html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, '').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

function buildSitemap(urls: string[]): string {
  const items = urls
    .map((u) => `  <url>\n    <loc>${escapeXml(u)}</loc>\n    <lastmod>${CONTENT_REVISION_DATE}</lastmod>\n  </url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>\n`;
}

/** Stand-alone articles: public/stories/<slug>/index.html */
const STORY_SLUGS = ['59-running-shoes'];

async function main() {
  if (!existsSync(DIST)) {
    console.error('[prerender] dist/ not found. Run `vite build` first.');
    process.exit(1);
  }

  const templatePath = resolve(DIST, 'index.html');
  const template = await readFile(templatePath, 'utf-8');

  const pages: PrerenderedPage[] = [];

  // Result pages (before the landing page overwrites dist/index.html: they use the pristine template).
  for (const slug of CANONICAL_SLUGS) {
    const answers = answersFromSlug(slug);
    if (!answers) {
      console.error(`[prerender] invalid canonical slug: ${slug}`);
      process.exit(1);
    }
    pages.push(buildPrerenderedPage(slug, answers));
  }
  pages.push(...buildAllEntityPages());
  const landing = buildLandingPage();
  // The landing page is the real React page (hero, top picks, hubs, FAQ), rendered here so the first paint is
  // the finished page and the browser only attaches event handlers. Head tags still come from buildLandingPage.
  // The renderer is a Vite SSR bundle (see PRERENDER_OUT_DIR in vite.config.ts), built just before this script.
  const rendererPath = resolve(ROOT, 'node_modules/.cache/runmatch-prerender/entry-prerender.mjs');
  if (!existsSync(rendererPath)) {
    console.error('[prerender] renderer bundle missing. Run `vite build --ssr src/entry-prerender.tsx` first.');
    process.exit(1);
  }
  // Some modules touch browser storage when they load (the generated browser client passes `localStorage` to its
  // auth options). Nothing is stored during the render; an in-memory stand-in only lets those modules load in Node.
  for (const key of ['localStorage', 'sessionStorage'] as const) {
    if (!(key in globalThis)) {
      const store = new Map<string, string>();
      Object.defineProperty(globalThis, key, {
        configurable: true,
        value: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => void store.set(k, String(v)),
          removeItem: (k: string) => void store.delete(k),
          clear: () => store.clear(),
          key: (i: number) => [...store.keys()][i] ?? null,
          get length() { return store.size; },
        },
      });
    }
  }
  const { renderAppHtml } = (await import(pathToFileURL(rendererPath).href)) as typeof import('../src/entry-prerender');
  landing.bodyHtml = await renderAppHtml('/');
  for (const needle of ['<h1', 'Get My Match', 'Frequently']) {
    if (!landing.bodyHtml.includes(needle)) throw new Error(`[prerender] landing render is missing "${needle}"`);
  }

  // The same for every other page. The summary from prerender-seo.ts is the list of words that must survive: a page
  // whose h1 is missing, or that shows a loading or "not found" screen, stops the build.
  for (const page of pages) {
    const html = await renderAppHtml(`/${page.path}/`);
    const h1 = plain((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) ?? [])[1] ?? '');
    const want = plain((page.bodyHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) ?? [])[1] ?? '').replace(/ \(\d{4}\)$/, '');
    if (!h1 || h1.replace(/ \(\d{4}\)$/, '') !== want) throw new Error(`[prerender] ${page.path}: h1 is "${h1}", expected "${want}"`);
    if (/Loading page|\$RC\(/.test(html)) throw new Error(`[prerender] ${page.path}: rendered as a loading screen`);
    page.bodyHtml = html;
  }

  for (const page of pages) await writePage(template, page, true);
  await writePage(template, landing, true);

  const indexable = [landing, ...pages].filter((p) => p.indexable);
  const noindexed = pages.filter((p) => !p.indexable);

  await writeFile(resolve(DIST, 'sitemap.xml'), buildSitemap([...indexable.map((p) => p.url), ...STORY_SLUGS.map((s) => `${appUrl()}stories/${s}/`)]), 'utf-8');
  await writeFile(
    resolve(DIST, 'robots.txt'),
    `User-agent: *\nAllow: /\nSitemap: ${appUrl()}sitemap.xml\n`,
    'utf-8',
  );

  // Lets the edge Worker tell real pages from unknown URLs (soft-404 fix).
  const manifest = {
    version: 1,
    shoeIds: allShoeIds(),
    shoeAliases: SHOE_ID_ALIASES,
    brandSlugs: allBrandSlugs(),
    categorySlugs: allCategorySlugs(),
    comparisonSlugs: allComparisonSlugs(),
    canonicalResultSlugs: [...CANONICAL_SLUGS],
    storySlugs: STORY_SLUGS,
  };
  await writeFile(resolve(DIST, 'route-manifest.json'), JSON.stringify(manifest), 'utf-8');

  console.log(`[prerender] ✓ landing + ${pages.length} pages written`);
  console.log(`[prerender] ✓ sitemap.xml: ${indexable.length} indexable URLs`);
  console.log(`[prerender] ✓ ${noindexed.length} pages kept out of the sitemap (noindex,follow, or canonicalised to a sibling)`);
  console.log('[prerender] ✓ route-manifest.json, robots.txt');
}

await main().catch((err) => {
  console.error('[prerender] fatal:', err);
  process.exit(1);
});

for (const name of ['sitemap.xml','robots.txt']) await import('node:fs/promises').then(fs => fs.copyFile(resolve(DIST,name),resolve('public',name)));
