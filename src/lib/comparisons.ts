/**
 * Curated head-to-head shoe comparison pairs.
 *
 * Each pair generates a dedicated SEO landing page at
 * /compare/:slug (slug format: "{shoe-a-id}-vs-{shoe-b-id}").
 *
 * A pair earns a page only when people search for it and both shoes are in our
 * data. The words on the page come from comparison-answer.ts; the figures and
 * their sources are in shoe-facts.ts and docs/CATALOG.md.
 */
import { shoeDatabase, Shoe } from './shoe-database';

export interface ComparisonPair {
  a: string; // shoe id
  b: string; // shoe id
  /** One short line for the hub cards and the shoe pages. */
  angle?: string;
  /** For two different shoes: a reason the figures do not show, from the maker. Completes "Buy the … if you want …". */
  wants?: { a?: string; b?: string };
  /** For two versions of one shoe line: what the maker changed, in our words, from the maker's own page. */
  update?: UpdateNote;
}

export interface UpdateNote {
  /** Completes "What really changed is …". */
  key: string;
  /** Completes "… only if …": the reason to pay for the new one. */
  newFor: string;
  /** Lines for the "What changed" list that the figures alone do not show. */
  changes: string[];
  /** Set only where the figures cannot tell (a missing weight or foam). */
  big?: boolean;
}

export const COMPARISONS: ComparisonPair[] = [
  { a: 'nike-pegasus-41', b: 'brooks-ghost-17', angle: 'The classic daily-trainer showdown' },
  { a: 'nike-pegasus-41', b: 'asics-novablast-5', angle: 'Versatile workhorse vs bouncy daily' },
  { a: 'brooks-ghost-17', b: 'asics-gel-nimbus-28', angle: 'Balanced cushion vs plush max-cushion' },
  { a: 'hoka-bondi-9', b: 'asics-gel-nimbus-28', angle: 'Max-cushion heavyweights' },
  { a: 'hoka-bondi-9', b: 'brooks-glycerin-max-2', angle: 'Premium recovery shoe face-off' },
  { a: 'nike-alphafly-3', b: 'nike-vaporfly-3', angle: 'Alphafly vs Vaporfly: which super shoe?' },
  { a: 'nike-vaporfly-3', b: 'adidas-adios-pro-4', angle: 'Vaporfly vs Adios Pro: marathon PR battle' },
  { a: 'adidas-adios-pro-4', b: 'asics-superblast-3', angle: 'Carbon-plate racer vs super trainer' },
  { a: 'asics-superblast-3', b: 'hoka-mach-6', angle: 'Lightweight super trainers compared' },
  { a: 'asics-gel-kayano-32', b: 'brooks-adrenaline-gts-25', angle: 'Stability classics for overpronators' },
  { a: 'hoka-speedgoat-6', b: 'brooks-cascadia-20', angle: 'Trail kings: cushion vs grip' },
  { a: 'salomon-speedcross-6', b: 'hoka-speedgoat-6', angle: 'Technical trail showdown', wants: { a: 'grip in mud and on soft ground' } },
  { a: 'nb-1080-v14', b: 'hoka-bondi-9', angle: 'Plush daily trainers' },
  { a: 'saucony-ride-19', b: 'brooks-ghost-17', angle: 'Smooth daily trainer head-to-head' },
  {
    a: 'asics-novablast-5',
    b: 'asics-novablast-4',
    angle: 'Novablast 5 vs Novablast 4: should you upgrade?',
    update: {
      key: 'the foam, now FF BLAST MAX, and the upper',
      newFor: 'you want the newer foam, which ASICS made to feel bouncier',
      changes: [
        'Foam: ASICS moved the whole midsole to FF BLAST MAX and says it bounces back more than the foam before it.',
        'Upper: a jacquard mesh replaces the woven upper of the 4, to let more air through.',
      ],
      big: true,
    },
  },
  { a: 'nike-pegasus-41', b: 'nike-pegasus-premium', angle: 'Pegasus 41 vs Pegasus Premium', wants: { b: "ZoomX, the foam of Nike's race shoes, in an everyday shoe" } },
  { a: 'adidas-boston-13', b: 'adidas-adios-pro-4', angle: 'Boston vs Adios Pro: tempo vs race' },
  { a: 'on-cloudsurfer-2', b: 'nike-pegasus-41', angle: 'On Cloudsurfer 2 vs Nike Pegasus 41' },
  { a: 'saucony-endorphin-pro-4', b: 'nike-vaporfly-3', angle: 'Endorphin Pro 4 vs Vaporfly 3' },
  { a: 'hoka-mach-6', b: 'saucony-kinvara-15', angle: 'Lightweight uptempo daily trainers' },
  // Added 25 Dec 2026: pairs people search for most (US searches a month are in docs/CATALOG.md).
  { a: 'hoka-bondi-9', b: 'hoka-clifton-10', angle: 'Most cushion or the lighter everyday Hoka?' },
  {
    a: 'hoka-mach-6',
    b: 'hoka-mach-7',
    angle: 'Is the Mach 7 worth it over the Mach 6?',
    update: {
      key: 'the outsole, which now has more rubber, and the upper',
      newFor: 'grip and a longer-lasting outsole matter to you',
      changes: [
        'Outsole: Hoka added rubber for better grip and longer wear. That is also why the 7 is slightly heavier.',
        'Upper: a new, more refined knit-look mesh.',
      ],
    },
  },
  {
    a: 'nike-pegasus-41',
    b: 'nike-pegasus-42',
    angle: 'Is the Pegasus 42 worth it over the 41?',
    update: {
      key: 'the Air Zoom cushioning, now one curved unit along the whole foot instead of two separate ones, and a roomier forefoot',
      newFor: 'you want more room for your toes',
      changes: [
        'Cushioning unit: the 42 has one curved Air Zoom unit along the whole foot. The 41 has two separate ones, under the heel and under the forefoot.',
        'Room: Nike gave the 42 more space in the forefoot and around the toes.',
      ],
    },
  },
  { a: 'brooks-ghost-18', b: 'brooks-glycerin-23', angle: 'Everyday Ghost or softer Glycerin?' },
  {
    a: 'nb-1080-v14',
    b: 'nb-1080-v15',
    angle: 'Is the 1080 v15 worth it over the v14?',
    update: {
      key: 'the foam, now Infinion instead of Fresh Foam X, and the weight, which drops by 37 g per shoe',
      newFor: 'you want a clearly lighter shoe',
      changes: ['Foam: New Balance moved the 1080 from Fresh Foam X to a new foam called Infinion.'],
    },
  },
  {
    a: 'brooks-ghost-17',
    b: 'brooks-ghost-18',
    angle: 'Is the Ghost 18 worth it over the 17?',
    update: {
      key: 'the upper: a new air mesh, a softer tongue and a lower heel collar',
      newFor: 'you want the softer tongue and the lower heel collar',
      changes: ['Upper: a new air mesh, a softer flat-knit tongue and a lower heel collar.', 'Sockliner: a different one, OrthoLite X-60.'],
    },
  },
  { a: 'adidas-boston-13', b: 'adidas-evo-sl', angle: 'Rods for fast days or the lighter all-rounder?' },
  {
    a: 'asics-novablast-5',
    b: 'asics-novablast-6',
    angle: 'Is the Novablast 6 worth it over the 5?',
    update: {
      key: 'a second foam, FF TURBO SQUARED, under the forefoot and grippier rubber at the front',
      newFor: 'you want more bounce at toe-off',
      changes: [
        'Forefoot: a pod of FF TURBO SQUARED foam sits under the forefoot. ASICS says it returns more energy.',
        'Outsole: ASICSGRIP rubber at the front for better traction.',
        'Upper: refined to let more air through and to adapt to the foot.',
      ],
    },
  },
  { a: 'nike-vaporfly-4', b: 'nike-alphafly-3', angle: 'The lighter racer or the more cushioned one?', wants: { b: 'more cushion, with two Air Zoom units under the forefoot' } },
  {
    a: 'asics-gel-kayano-32',
    b: 'asics-gel-kayano-33',
    angle: 'Is the Kayano 33 worth it over the 32?',
    update: {
      key: 'the support system, now FLUIDSUPPORT instead of the 4D Guidance System, and a softer top layer of foam',
      newFor: 'you want a softer shoe that still supports you',
      changes: [
        'Support: FLUIDSUPPORT replaces the 4D Guidance System. ASICS says it guides the foot from heel to toe-off.',
        'Foam: a soft top layer of FF BLAST MAX over a layer of FF BLAST PLUS. The 32 uses FF BLAST PLUS.',
        'Upper: a redesigned mesh that lets more air through.',
      ],
    },
  },
];

export function buildComparisonSlug(aId: string, bId: string): string {
  return `${aId}-vs-${bId}`;
}

export function parseComparisonSlug(slug: string): { aId: string; bId: string } | null {
  const idx = slug.indexOf('-vs-');
  if (idx === -1) return null;
  return { aId: slug.slice(0, idx), bId: slug.slice(idx + 4) };
}

export interface ResolvedComparison {
  pair: ComparisonPair;
  slug: string;
  a: Shoe;
  b: Shoe;
  h1: string;
}

const shoeMap = new Map(shoeDatabase.map(s => [s.id, s]));

export function getComparison(slug: string): ResolvedComparison | null {
  const parsed = parseComparisonSlug(slug);
  if (!parsed) return null;
  const a = shoeMap.get(parsed.aId);
  const b = shoeMap.get(parsed.bId);
  if (!a || !b) return null;
  const pair = COMPARISONS.find(p =>
    (p.a === parsed.aId && p.b === parsed.bId) ||
    (p.a === parsed.bId && p.b === parsed.aId),
  ) || { a: parsed.aId, b: parsed.bId };
  return { pair, slug: buildComparisonSlug(a.id, b.id), a, b, h1: `${a.brand} ${a.model} vs ${b.brand} ${b.model}` };
}

export function getAllComparisons(): ResolvedComparison[] {
  return COMPARISONS
    .map(p => getComparison(buildComparisonSlug(p.a, p.b)))
    .filter((c): c is ResolvedComparison => c !== null);
}
