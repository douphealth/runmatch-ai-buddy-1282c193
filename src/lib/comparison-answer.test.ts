import { describe, expect, it } from 'vitest';
import { getAllComparisons } from './comparisons';
import { TINY_WEIGHT_G, comparisonAnswer, comparisonFaqs, comparisonMeta, relatedComparisons } from './comparison-answer';
import { SHOE_FACTS, factsFor, hasWide, shopConfirms, weightOf } from './shoe-facts';
import { shoeDatabase } from './shoe-database';
import wearCatalog from '../../cloudflare/wear/catalog.json';
import { buildComparisonPage, buildShoePage } from './prerender-seo';
import { comparisonSeo, shoeFaqs } from './entity-seo';
import { getNewerVersion, getWatchOuts } from './shoe-insights';
import { scoreShoes } from './scoring-engine';
import { buildShortlist } from './shortlist';
import { defaultAnswers, type QuizAnswers } from './quiz-data';

const all = getAllComparisons();
const bySlug = (slug: string) => {
  const c = all.find((x) => x.slug === slug);
  if (!c) throw new Error(`no comparison ${slug}`);
  return c;
};
const words = (c: (typeof all)[number]) => {
  const x = comparisonAnswer(c);
  return [...x.short, ...x.different, ...x.same, ...x.feel, ...x.neither.map((n) => n.text), ...x.notes.map((n) => n.text), ...comparisonFaqs(c).flatMap((f) => [f.question, f.answer])];
};
const MAKER_HOSTS = /^https:\/\/(www\.nike\.com|www\.hoka\.com|www\.brooksrunning\.com|www\.newbalance\.com|www\.adidas\.com|www\.asics\.com|corp\.asics\.com|www\.saucony\.com|press\.on-running\.com|www\.salomon\.com)\//;

describe('comparison pages: the pairs', () => {
  it('has the ten pairs added for proven demand, and no duplicate pair', () => {
    for (const slug of [
      'hoka-bondi-9-vs-hoka-clifton-10', 'hoka-mach-6-vs-hoka-mach-7', 'nike-pegasus-41-vs-nike-pegasus-42', 'brooks-ghost-18-vs-brooks-glycerin-23', 'nb-1080-v14-vs-nb-1080-v15',
      'brooks-ghost-17-vs-brooks-ghost-18', 'adidas-boston-13-vs-adidas-evo-sl', 'asics-novablast-5-vs-asics-novablast-6', 'nike-vaporfly-4-vs-nike-alphafly-3', 'asics-gel-kayano-32-vs-asics-gel-kayano-33',
    ]) expect(bySlug(slug)).toBeTruthy();
    expect(all).toHaveLength(30);
    expect(new Set(all.map((c) => [c.a.id, c.b.id].sort().join('|'))).size).toBe(all.length);
  });

  it('every shoe on a comparison page has the maker facts behind it', () => {
    for (const c of all) for (const s of [c.a, c.b]) expect(factsFor(s), s.id).toBeTruthy();
  });

  it('two versions of one shoe carry a note on what the maker changed', () => {
    for (const c of all) if (comparisonAnswer(c).type === 'update') expect(c.pair.update?.changes.length, c.slug).toBeGreaterThan(0);
  });
});

describe('comparison pages: the words', () => {
  it('starts with a plain answer of two or three sentences that names both shoes', () => {
    for (const c of all) {
      const { short } = comparisonAnswer(c);
      expect(short.length, c.slug).toBeGreaterThanOrEqual(2);
      expect(short.length, c.slug).toBeLessThanOrEqual(3);
      expect(short[0], c.slug).toMatch(/^(Buy|Take|The|On paper)/);
      for (const s of [c.a, c.b]) expect(short[0].includes(s.model) || short[0].includes(s.model.split(' ').pop()!), `${c.slug}: ${s.model}`).toBe(true);
    }
  });

  it('claims no test, run, rating or shop price of our own, and no health benefit', () => {
    for (const c of all)
      for (const t of words(c)) {
        expect(t, c.slug).not.toMatch(/\bwe (tested|tried|wore|ran in|measured|love|recommend)\b|\bour (test|tester|runner)s?\b|in our testing|hands-on|\bstars?\b|rated|best-?seller|prevents?|reduces? (the )?(risk|injur)|injury|pain/i);
        expect(t, c.slug).not.toMatch(/undefined|NaN|null|\[object|\s{2,}|foam foam|\band and\b/);
        expect(t, c.slug).toMatch(/[.?!]$/);
      }
  });

  it('says on every page that the feel is read from the figures, not from a run', () => {
    for (const c of all) expect(comparisonAnswer(c).feel.at(-1), c.slug).toMatch(/We did not run the two side by side/);
  });

  it('never says the figures are too close right after naming a real gap in cushion, foam height, weight or drop', () => {
    for (const c of all) {
      const { feel, short } = comparisonAnswer(c);
      if (feel.some((t) => /too close to predict/.test(t))) expect(short.join(' '), c.slug).not.toMatch(/really different: [^.]*(cushion|foam height|weight|drop)/);
    }
  });

  it('calls a tiny weight gap tiny and never sells it as a reason', () => {
    const c = bySlug('nike-pegasus-41-vs-nike-pegasus-42');
    const gap = Math.abs(weightOf(c.a).grams - weightOf(c.b).grams);
    expect(gap).toBeLessThanOrEqual(TINY_WEIGHT_G);
    expect(comparisonAnswer(c).same.join(' ')).toContain(`A gap of ${gap} g is tiny.`);
    for (const x of all) {
      const [wa, wb] = [weightOf(x.a), weightOf(x.b)];
      if (Math.abs(wa.grams - wb.grams) <= TINY_WEIGHT_G) expect(comparisonAnswer(x).short.join(' '), x.slug).not.toMatch(/lighter shoe/);
    }
  });

  it('does not crown a lighter shoe when the makers weighed different sizes', () => {
    for (const c of all) {
      const [wa, wb] = [weightOf(c.a), weightOf(c.b)];
      if (wa.size === wb.size) continue;
      const row = comparisonAnswer(c).rows.find((r) => r.label.startsWith('Weight'))!;
      expect(row.win, c.slug).toBeNull();
    }
  });

  it('puts side support only on shoes built for it', () => {
    const row = (slug: string) => comparisonAnswer(bySlug(slug)).rows.find((r) => r.label === 'Side support')!;
    expect(row('asics-gel-kayano-32-vs-asics-gel-kayano-33')).toMatchObject({ a: 'Yes', b: 'Yes' });
    expect(row('salomon-speedcross-6-vs-hoka-speedgoat-6')).toMatchObject({ a: 'No, neutral', b: 'No, neutral' });
  });
});

describe('comparison pages: title, description, links', () => {
  it('has unique titles and descriptions that fit, without the old wording', () => {
    const metas = all.map(comparisonMeta);
    expect(new Set(metas.map((m) => m.title)).size).toBe(all.length);
    expect(new Set(metas.map((m) => m.description)).size).toBe(all.length);
    for (const m of metas) {
      expect(m.title.length, m.title).toBeLessThanOrEqual(60);
      expect(m.description.length, m.description).toBeLessThanOrEqual(160);
      expect(m.description.length, m.description).toBeGreaterThanOrEqual(100);
      expect(`${m.title} ${m.description}`).not.toMatch(/structured specs|quiz|\bAI\b/i);
    }
  });

  it('links related comparisons to one another: four or more out, two or more in', () => {
    const inbound = new Map(all.map((c) => [c.slug, 0]));
    for (const c of all) {
      const rel = relatedComparisons(c);
      expect(rel.length, c.slug).toBeGreaterThanOrEqual(4);
      expect(rel.some((r) => r.slug === c.slug)).toBe(false);
      for (const r of rel) inbound.set(r.slug, inbound.get(r.slug)! + 1);
    }
    for (const [slug, n] of inbound) expect(n, slug).toBeGreaterThanOrEqual(2);
  });

  it('puts the affiliate line and both buy links before the details, and names each shoe on its link', () => {
    for (const c of all) {
      const html = buildComparisonPage(c).bodyHtml;
      const line = html.indexOf('Affiliate links: as an Amazon Associate');
      const buy = [...html.matchAll(/<a href="https:\/\/www\.amazon\.com[^"]+" rel="noopener noreferrer sponsored" target="_blank">([^<]+)<\/a>/g)];
      expect(buy.map((m) => m[1]), c.slug).toEqual([`${c.a.brand} ${c.a.model} on Amazon`, `${c.b.brand} ${c.b.model} on Amazon`]);
      expect(line, c.slug).toBeGreaterThan(html.indexOf('The short answer'));
      expect(line, c.slug).toBeLessThan(buy[0].index!);
      expect(buy[1].index!, c.slug).toBeLessThan(html.indexOf(`<h2>${comparisonAnswer(c).differentTitle}</h2>`));
    }
  });

  it('FAQ data equals the questions on the page, and no Product type is claimed', () => {
    for (const c of all) {
      const page = buildComparisonPage(c);
      const seo = JSON.stringify(comparisonSeo(c));
      expect(seo).not.toMatch(/"@type":"(Product|Offer|AggregateRating|Review)"/);
      for (const f of comparisonFaqs(c)) {
        expect(seo, c.slug).toContain(JSON.stringify(f.question));
        expect(page.bodyHtml, c.slug).toContain(f.question.replace(/&/g, '&amp;').replace(/'/g, '&#39;'));
      }
    }
  });
});

describe('maker facts', () => {
  const shoes = new Map(shoeDatabase.map((s) => [s.id, s]));

  it('belong to shoes in the catalog and point to the maker or to our own reviews', () => {
    for (const [id, f] of Object.entries(SHOE_FACTS)) {
      expect(shoes.has(id), id).toBe(true);
      if (f.source.url) expect(f.source.url, id).toMatch(MAKER_HOSTS);
      else expect(f.source.via, id).toBe('search');
      for (const u of [f.review, f.alsoRead?.url, f.successor?.review]) if (u) expect(u, id).toMatch(/^https:\/\/gearuptofit\.com\/review\/[a-z0-9/-]+\/$/);
    }
  });

  it('agree with the catalog: foam heights give the drop, and weights are close', () => {
    for (const [id, f] of Object.entries(SHOE_FACTS)) {
      const s = shoes.get(id)!;
      if (f.heelMM && f.forefootMM) expect(Math.abs(f.heelMM - f.forefootMM - s.dropMM), id).toBeLessThanOrEqual(1);
      if (f.weightG) expect(Math.abs(f.weightG - s.weightGrams), id).toBeLessThanOrEqual(20);
      if (f.listUSD) expect(Math.abs(f.listUSD - s.priceUSD), id).toBeLessThanOrEqual(15);
    }
  });

  it('an unconfirmed wide size is never shown as a yes', () => {
    for (const [id, f] of Object.entries(SHOE_FACTS)) if (f.wide === 'unconfirmed') expect(hasWide(shoes.get(id)!), id).toBeNull();
  });
});

describe('facts checked again on 25 December 2026', () => {
  const shoe = (id: string) => shoeDatabase.find((s) => s.id === id)!;

  it('wide sizes: the quiz data and the maker facts say the same thing for every shoe', () => {
    for (const [id, f] of Object.entries(SHOE_FACTS)) if (f.wide) expect(shoe(id).widthOptions, id).toBe(f.wide === 'yes');
    // ASICS 1011B975 and 1011C242, On 3MF3102 and Salomon LG9372 are wide versions; Brooks sells the Max 2 in one width.
    for (const id of ['asics-novablast-4', 'asics-novablast-5', 'asics-novablast-6', 'on-cloudsurfer-2', 'salomon-speedcross-6']) expect(hasWide(shoe(id)), id).toBe(true);
    expect(hasWide(shoe('brooks-glycerin-max-2'))).toBe(false);
    for (const id of ['adidas-boston-13', 'adidas-evo-sl', 'nike-pegasus-premium', 'nike-vaporfly-4']) {
      expect(shoe(id).widthOptions, id).toBe(false);
      expect(hasWide(shoe(id)), id).toBeNull(); // never "no" either: we could not confirm it
    }
  });

  it('the comparison pages repeat those widths', () => {
    const wide = (slug: string) => comparisonAnswer(bySlug(slug)).rows.find((r) => r.label === 'Wide sizes')!;
    expect(wide('asics-novablast-5-vs-asics-novablast-6')).toMatchObject({ a: 'Yes', b: 'Yes' });
    expect(wide('on-cloudsurfer-2-vs-nike-pegasus-41')).toMatchObject({ a: 'Yes', b: 'Yes' });
    expect(wide('adidas-boston-13-vs-adidas-evo-sl')).toMatchObject({ a: 'Not confirmed', b: 'Not confirmed' });
    expect(wide('hoka-bondi-9-vs-brooks-glycerin-max-2')).toMatchObject({ a: 'Yes', b: 'Not listed' });
    expect(comparisonAnswer(bySlug('adidas-boston-13-vs-adidas-evo-sl')).neither.map((n) => n.text).join(' ')).toContain('You need a wide size. We could not confirm one for either shoe.');
  });

  it('the quiz uses the same widths and prices', () => {
    const runner = (o: Partial<QuizAnswers>): QuizAnswers => ({ ...defaultAnswers, footType: 'neutral', pronation: 'neutral', weeklyMileage: 30, distance: '10k', terrain: 'road', paceGoal: 'moderate', injuries: [], brand: [], budget: [], ...o });
    // Someone with a wide foot who likes their pair may keep it only when we list it in wide.
    const keeps = (id: string) => buildShortlist(runner({ footType: 'wide', currentShoe: id, currentShoeIssues: ['none'] })).keep?.current.id;
    for (const id of ['asics-novablast-6', 'on-cloudsurfer-2']) expect(keeps(id), id).toBe(id);
    for (const id of ['adidas-boston-13', 'adidas-evo-sl', 'brooks-glycerin-max-2']) expect(keeps(id), id).toBeUndefined();
    const inBudget = (budget: string) => scoreShoes(runner({ pronation: 'overpronation', budget: [budget] })).map((x) => x.shoe.id);
    expect(inBudget('100-150')).not.toContain('brooks-adrenaline-gts-25');
    expect(inBudget('150-200')).toContain('brooks-adrenaline-gts-25');
  });

  it("prices are the maker's list price: the Adrenaline GTS 25 costs $155", () => {
    expect(shoe('brooks-adrenaline-gts-25').priceUSD).toBe(155);
    const price = comparisonAnswer(bySlug('asics-gel-kayano-32-vs-brooks-adrenaline-gts-25')).rows.find((r) => /price/i.test(r.label))!;
    expect(price).toMatchObject({ a: '$165', b: '$155' });
    expect(shoe('salomon-speedcross-6').priceUSD).toBe(150);
    expect(shoe('saucony-ride-19').priceUSD).toBe(145);
    expect(shoe('hoka-clifton-10').priceUSD).toBe(155);
    for (const [id, f] of Object.entries(SHOE_FACTS)) if (f.listUSD) expect(Math.abs(f.listUSD - shoe(id).priceUSD), id).toBeLessThanOrEqual(5);
  });

  it("weights and foam heights are the maker's: Clifton 11, Kinvara 16, Guide 19", () => {
    expect(shoe('hoka-clifton-11').weightGrams).toBe(283);
    expect(shoe('saucony-kinvara-16').weightGrams).toBe(206);
    expect(shoe('saucony-kinvara-16').highlights).toEqual(['28/24 mm stack', '4 mm drop', 'Light at 206 g']);
    expect(shoe('saucony-guide-19')).toMatchObject({ weightGrams: 278, dropMM: 6 });
    expect(shoe('saucony-guide-19').highlights).toContain('39/33 mm stack');
    for (const s of shoeDatabase)
      for (const h of s.highlights) {
        const g = h.match(/^Light at (\d+) g$/);
        if (g) expect(Number(g[1]), s.id).toBe(s.weightGrams);
      }
  });

  it('says a newer model exists on the shoe page, in its questions and in the notes next to a quiz result', () => {
    const next = {
      'adidas-evo-sl': 'EVO SL 2', 'asics-gel-nimbus-28': 'Gel-Nimbus 29', 'brooks-adrenaline-gts-25': 'Adrenaline GTS 26', 'brooks-glycerin-max-2': 'Glycerin Max 3',
      'hoka-bondi-9': 'Bondi 10', 'nike-alphafly-3': 'Alphafly 4', 'on-cloudsurfer-2': 'Cloudsurfer 3',
    };
    expect(Object.entries(SHOE_FACTS).filter(([, f]) => f.successor).map(([id]) => id).sort()).toEqual(Object.keys(next).sort());
    for (const [id, name] of Object.entries(next)) {
      const s = shoe(id);
      const text = factsFor(s)!.successor!.text;
      expect(getNewerVersion(s), id).toBeUndefined();
      expect(text, id).toContain(name);
      expect(getWatchOuts(s, undefined, 4).join(' '), id).toContain(`Newer model: ${text}.`);
      expect(buildShoePage(s).bodyHtml, id).toContain('<strong>Newer model:</strong>');
      expect(shoeFaqs(s, 'shoe').at(-1)!.answer, id).toContain(name);
    }
    expect(getNewerVersion(shoe('hoka-clifton-10'))?.id).toBe('hoka-clifton-11'); // this one is in our data
  });

  it('names a running shop only for figures that agree with the maker, and does not link to it', () => {
    expect(shopConfirms(SHOE_FACTS['hoka-bondi-9'])).toEqual(['weight', 'foam height', 'price', 'wide sizes']);
    expect(shopConfirms(SHOE_FACTS['adidas-boston-13'])).toEqual(['price']); // the shop lists another weight and foam height
    expect(shopConfirms(SHOE_FACTS['brooks-ghost-18'])).toEqual([]);
    for (const [id, f] of Object.entries(SHOE_FACTS)) {
      if (f.shop) expect(f.shop.url, id).toMatch(/^https:\/\/www\.fleetfeet\.com\/products\/mens-[a-z0-9-]+$/);
      if (f.source.via === 'search') expect(f.shop, `${id}: read from a search index, so a shop page must stand next to it`).toBeTruthy();
    }
    const html = buildComparisonPage(bySlug('hoka-bondi-9-vs-hoka-clifton-10')).bodyHtml;
    expect(html).toContain('Hoka Bondi 9 on the Hoka site</a> (weight, foam height, price and wide sizes also checked at Fleet Feet, a US running shop)');
    expect(html).not.toContain('href="https://www.fleetfeet.com');
  });

  it('the wear tracker uses the same figures as the quiz', () => {
    const wear = new Map((wearCatalog as { sku: string; weight_g: number; price: number; wide_available: boolean; drop_mm: number }[]).map((x) => [x.sku, x]));
    for (const s of shoeDatabase) {
      const x = wear.get(s.id);
      if (x) expect({ g: x.weight_g, usd: x.price, wide: x.wide_available, drop: x.drop_mm }, s.id).toEqual({ g: s.weightGrams, usd: s.priceUSD, wide: s.widthOptions, drop: s.dropMM });
    }
  });
});
