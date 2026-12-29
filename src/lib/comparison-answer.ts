/**
 * The words on a comparison page: who should buy which shoe, what is really different, what is the same, how that
 * should feel and who should buy neither.
 *
 * Every sentence is built by the rules below from shoe-facts.ts (the maker's figures), shoe-database.ts and, for an
 * old-against-new pair, the short `update` note next to the pair in comparisons.ts. Nothing here claims a test, a run,
 * a rating or a shop price. A small gap is called small, and two weights are only compared when both are for the same size.
 *
 * One implementation feeds the React page, the pre-rendered HTML, the FAQ data and the <head>, so they cannot drift apart.
 * Pure: no React, no browser globals.
 */
import { getAllComparisons, type ResolvedComparison } from './comparisons';
import { shoeDatabase, type Shoe } from './shoe-database';
import { getNewerVersion, parseModel } from './shoe-insights';
import { FACTS_CHECKED_LABEL, factsFor, hasWide, shopConfirms, stackOf, toOz, weightOf, type ShoeKind } from './shoe-facts';

/** Up to this many grams per shoe we call the gap tiny. */
export const TINY_WEIGHT_G = 10;
/** Weights for different sizes only count as different from this gap on. */
const ROUGH_WEIGHT_G = 25;
const REAL_STACK_MM = 3;
const REAL_DROP_MM = 2;
const REAL_PRICE_USD = 10;
/** weightOf() says this when the maker does not name the size. */
const SAMPLE = "men's sample";

export interface AnswerLink {
  label: string;
  /** Path inside the app (no slash at the start) or a full URL. */
  to: string;
}
export interface AnswerLine {
  text: string;
  link?: AnswerLink;
}
export interface ComparisonRow {
  label: string;
  a: string;
  b: string;
  win: 'a' | 'b' | null;
}
export interface ComparisonAnswer {
  type: 'update' | 'rivals';
  /** Two or three sentences: who should buy which, and why. */
  short: string[];
  differentTitle: string;
  different: string[];
  same: string[];
  feel: string[];
  neither: AnswerLine[];
  /** Newer models a buyer should know about first. */
  notes: AnswerLine[];
  rows: ComparisonRow[];
  /** `note` = what we could not read on the maker's own page, and what a running shop confirms. */
  sources: { label: string; url?: string; note?: string }[];
  reviews: AnswerLink[];
}

const nameOf = (s: Shoe) => `${s.brand} ${s.model}`;
const kindOf = (s: Shoe): ShoeKind => factsFor(s)?.kind ?? (s.category === 'hybrid' ? 'daily' : s.category);
const list = (items: string[]): string => (items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
/** Built for overpronation. A shoe also listed for neutral runners is not a support shoe. */
const hasSupport = (s: Shoe) => s.pronation.includes('overpronation') && !s.pronation.includes('neutral');
/** A plain description starts small inside a sentence, a brand name keeps its capitals. */
const foamWord = (f: string) => (/^(Supercritical|Nitrogen|Compression)/.test(f) ? f.charAt(0).toLowerCase() + f.slice(1) : f);
/** "ReactX foam", but "supercritical foam" and "Fresh Foam X" without a second "foam". */
const foamName = (f: string) => (/foam/i.test(f) ? foamWord(f) : `${foamWord(f)} foam`);
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const num = (n: number) => String(Math.round(n * 10) / 10);
/** Two numbers with one unit; "in both" when they are equal. */
const two = (a: number, b: number, unit: string) => (a === b ? `${num(a)} ${unit} in both` : `${num(a)} and ${num(b)} ${unit}`);
const usd = (a: number, b: number) => (a === b ? `$${a} for both` : `$${a} and $${b}`);

const KIND_LABEL: Record<ShoeKind, string> = {
  daily: 'Everyday running',
  speed: 'Faster days',
  race: 'Race day',
  trail: 'Trails',
  'max-cushion': 'Easy and long runs, heavily cushioned',
  stability: 'Everyday running with side support',
  'long-run': 'Long runs in training',
};
const KIND_WANT: Record<ShoeKind, string> = {
  daily: 'one pair for most of your everyday runs',
  speed: 'a pair for your faster days',
  race: 'a shoe for race day',
  trail: 'a shoe for trails',
  'max-cushion': 'the most cushion for easy and long runs',
  stability: 'built-in side support',
  'long-run': 'a light trainer for long runs',
};

// ---------------------------------------------------------------------------------------------------------------------
// Measuring the gaps
// ---------------------------------------------------------------------------------------------------------------------

function measure(a: Shoe, b: Shoe) {
  const wa = weightOf(a);
  const wb = weightOf(b);
  const grams = Math.abs(wa.grams - wb.grams);
  const sameSize = wa.fromMaker && wb.fromMaker && wa.size === wb.size && (a.brand === b.brand || wa.size !== SAMPLE);
  const weight = {
    a: wa,
    b: wb,
    grams,
    sameSize,
    tiny: sameSize && grams <= TINY_WEIGHT_G,
    real: sameSize ? grams > TINY_WEIGHT_G : grams >= ROUGH_WEIGHT_G,
    lighter: wa.grams < wb.grams ? a : b,
    /** Both makers name a size and it is not the same one. */
    otherSize: wa.size !== wb.size && ![wa.size, wb.size].includes(SAMPLE),
  };

  const sa = stackOf(a);
  const sb = stackOf(b);
  const stack = sa && sb
    ? {
        a: sa,
        b: sb,
        heelReal: Math.abs(sa.heel - sb.heel) >= REAL_STACK_MM,
        foreReal: Math.abs(sa.forefoot - sb.forefoot) >= REAL_STACK_MM,
        more: sa.heel + sa.forefoot > sb.heel + sb.forefoot ? a : b,
      }
    : null;

  const fa = factsFor(a);
  const fb = factsFor(b);
  const foam: 'same' | 'part' | 'new' | 'unknown' = !fa?.foams || !fb?.foams
    ? 'unknown'
    : fa.foams.join() === fb.foams.join()
      ? 'same'
      : fa.foams[0] === fb.foams[0]
        ? 'part'
        : 'new';

  const byList = !!(fa?.listUSD && fb?.listUSD);
  const pa = byList ? fa!.listUSD! : (fa?.launchUSD ?? a.priceUSD);
  const pb = byList ? fb!.listUSD! : (fb?.launchUSD ?? b.priceUSD);
  const price = { a: pa, b: pb, diff: Math.abs(pa - pb), real: Math.abs(pa - pb) >= REAL_PRICE_USD, cheaper: pa < pb ? a : b, word: byList ? 'list price' : 'launch price' };

  const drop = { a: a.dropMM, b: b.dropMM, diff: Math.abs(a.dropMM - b.dropMM), real: Math.abs(a.dropMM - b.dropMM) >= REAL_DROP_MM, lower: a.dropMM < b.dropMM ? a : b };
  const plated = [a, b].filter((s) => factsFor(s)?.plate);
  const supported = [a, b].filter(hasSupport);
  // Our own 1-10 scale only speaks when the makers' foam heights are not both known.
  const cushion = stack || a.cushioning === b.cushioning ? null : { a: a.cushioning, b: b.cushioning, step: Math.abs(a.cushioning - b.cushioning), more: a.cushioning > b.cushioning ? a : b };
  return { weight, stack, foam, price, drop, plated, supported, cushion };
}
type Gaps = ReturnType<typeof measure>;

/** Same shoe line, two versions: [older, newer]. */
function versions(a: Shoe, b: Shoe): [Shoe, Shoe] | null {
  const pa = parseModel(a);
  const pb = parseModel(b);
  if (pa.brand !== pb.brand || pa.family !== pb.family || pa.version === null || pb.version === null || pa.version === pb.version) return null;
  return pa.version < pb.version ? [a, b] : [b, a];
}

/** "Pegasus 42" next to "Pegasus 41" -> "42". */
export function shortModel(model: string, next: string): string {
  const w = model.split(' ');
  const n = next.split(' ');
  return w.length > 1 && w.slice(0, -1).join(' ') === n.slice(0, -1).join(' ') ? w[w.length - 1] : model;
}

const plateWord = (s: Shoe) => (/rods/i.test(factsFor(s)?.plate ?? '') ? 'rods in the midsole' : 'carbon plate');

// ---------------------------------------------------------------------------------------------------------------------
// The short answer
// ---------------------------------------------------------------------------------------------------------------------

/** What speaks for `x` against `y`, strongest first, as something a buyer would want. */
function reasonsFor(x: Shoe, y: Shoe, g: Gaps, noted?: string): string[] {
  const out: string[] = noted ? [noted] : [];
  const kind = kindOf(x);
  if (noted) { /* the pair's own note already says what the shoe is for */ }
  else if (kind !== kindOf(y)) out.push(KIND_WANT[kind]);
  else if (g.supported.length === 1 && g.supported[0] === x) out.push('built-in side support');
  if (g.stack && g.stack.more === x && kind !== 'max-cushion') {
    if (g.stack.heelReal) out.push('more foam underfoot');
    else if (g.stack.foreReal) out.push('more foam under the forefoot');
  }
  if (g.cushion?.more === x && kind !== 'max-cushion' && !noted) out.push(g.cushion.step > 1 ? 'more cushion' : 'a little more cushion');
  if (g.weight.real && g.weight.lighter === x) out.push('a lighter shoe');
  if (g.price.real && g.price.cheaper === x) out.push(`a lower ${g.price.word}`);
  if (hasWide(x) === true && hasWide(y) !== true) out.push('a wide size');
  if (out.length === 0 && g.drop.real) out.push(g.drop.lower === x ? `a flatter shoe (${num(x.dropMM)} mm drop)` : `a slightly higher heel (${num(x.dropMM)} mm drop)`);
  return out.slice(0, 3);
}

/** The gaps worth a buyer's attention, as "the drop (5 and 8 mm)", always in page order. */
function realGaps(a: Shoe, b: Shoe, g: Gaps): string[] {
  const out: string[] = [];
  if (g.supported.length === 1) out.push(`the side support (only the ${g.supported[0].model} has it)`);
  if (g.plated.length === 1) out.push(`the ${plateWord(g.plated[0])} (only in the ${g.plated[0].model})`);
  if (g.stack) {
    const { a: x, b: y, heelReal, foreReal } = g.stack;
    if (heelReal && foreReal) out.push(`the foam height (${num(x.heel)}/${num(x.forefoot)} and ${num(y.heel)}/${num(y.forefoot)} mm, heel and forefoot)`);
    else if (heelReal) out.push(`the foam under the heel (${two(x.heel, y.heel, 'mm')})`);
    else if (foreReal) out.push(`the foam under the forefoot (${two(x.forefoot, y.forefoot, 'mm')})`);
  }
  if (g.cushion && g.cushion.step > 1) out.push(`the cushion (${g.cushion.a} and ${g.cushion.b} on our 10-point scale)`);
  if (g.drop.real) out.push(`the drop (${two(g.drop.a, g.drop.b, 'mm')})`);
  if (g.weight.real) out.push(`the weight (${two(g.weight.a.grams, g.weight.b.grams, 'g')}${g.weight.sameSize ? '' : g.weight.otherSize ? ', weighed in different sizes' : ', sizes may differ'})`);
  if (g.price.real) out.push(`the ${g.price.word} (${usd(g.price.a, g.price.b)})`);
  if (g.foam === 'new' && (a.brand === b.brand || out.length < 2)) out.push(`the foam (${foamWord(factsFor(a)!.foams![0])} and ${foamWord(factsFor(b)!.foams![0])})`);
  return out;
}

/** What is equal, and what is too close to matter, as short noun phrases. */
function closeCalls(a: Shoe, b: Shoe, g: Gaps): { equal: string[]; close: string[] } {
  const equal: string[] = [];
  const close: string[] = [];
  if (g.stack && !g.stack.heelReal && g.stack.foreReal) (g.stack.a.heel === g.stack.b.heel ? equal : close).push(`the heel height (${two(g.stack.a.heel, g.stack.b.heel, 'mm').replace(' in both', '')})`);
  if (g.drop.diff === 0) equal.push(`the drop (${num(g.drop.a)} mm)`);
  else if (!g.drop.real) close.push(`the drop (${two(g.drop.a, g.drop.b, 'mm')})`);
  if (g.weight.tiny) (g.weight.grams === 0 ? equal : close).push(g.weight.grams === 0 ? `the weight (${g.weight.a.grams} g)` : `the weight (${num(g.weight.grams)} g apart)`);
  if (g.price.diff === 0) equal.push(`the ${g.price.word} ($${g.price.a})`);
  else if (!g.price.real) close.push(`the ${g.price.word} (${usd(g.price.a, g.price.b)})`);
  return { equal, close };
}

function shortRivals(c: ResolvedComparison, g: Gaps): string[] {
  const { a, b } = c;
  const mine = (s: Shoe) => (c.pair.a === s.id ? c.pair.wants?.a : c.pair.wants?.b);
  const ra = reasonsFor(a, b, g, mine(a));
  const rb = reasonsFor(b, a, g, mine(b));
  const gaps = realGaps(a, b, g).slice(0, 4);
  const { equal, close } = closeCalls(a, b, g);
  const out: string[] = [];
  if (ra.length && rb.length) out.push(`Buy the ${nameOf(a)} if you want ${list(ra)}; buy the ${nameOf(b)} if you want ${list(rb)}.`);
  else if (ra.length || rb.length) {
    const [x, y, why] = ra.length ? [a, b, ra] : [b, a, rb];
    out.push(`Buy the ${nameOf(x)} if you want ${list(why)}; if ${why.length > 1 ? 'none of that matters' : 'that does not matter'} to you, the ${nameOf(y)} is just as good a choice when it fits better or costs less in your size.`);
  } else out.push(`On paper the ${nameOf(a)} and the ${nameOf(b)} are close to a tie, so buy the one that fits you better or costs less in your size.`);
  if (gaps.length) out.push(`What is really different: ${list(gaps)}.`);
  const rest = [equal.length ? `the same in both: ${list(equal)}` : '', close.length ? `too close to matter: ${list(close)}` : ''].filter(Boolean);
  if (rest.length) out.push(`${cap(rest.join('; '))}.`);
  return out;
}

/** The older shoe is the better buy unless the foam, the weight or the drop really moved. */
function updateIsBig(c: ResolvedComparison, g: Gaps): boolean {
  return c.pair.update?.big ?? (g.foam === 'new' || g.weight.real || g.drop.real);
}

function shortUpdate(c: ResolvedComparison, older: Shoe, newer: Shoe, g: Gaps): string[] {
  const u = c.pair.update;
  const big = updateIsBig(c, g);
  const wants = u?.newFor ?? 'you want the current model';
  const first = big
    ? `The ${nameOf(newer)} is worth it if ${wants}; if not, take the ${older.model} when it is clearly cheaper in your size.`
    : `Take the ${nameOf(older)} if you find it clearly cheaper in your size, and pay more for the ${shortModel(newer.model, older.model)} only if ${wants}.`;

  const equal: string[] = [];
  const foams = factsFor(older)?.foams;
  if (g.foam === 'same' && foams) equal.push(foamName(foams[0]));
  if (g.foam === 'part' && foams) equal.push(`main foam (${foams[0]})`);
  if (g.drop.diff === 0) equal.push(`${num(g.drop.a)} mm drop`);
  if (g.weight.tiny && g.weight.grams === 0) equal.push('weight');
  if (g.price.diff === 0) equal.push(`$${g.price.a} ${g.price.word}`);
  const apart: string[] = [];
  if (g.weight.tiny && g.weight.grams > 0) apart.push(`${num(g.weight.grams)} g per shoe`);
  if (g.price.diff > 0 && !g.price.real) apart.push(`$${g.price.diff} in ${g.price.word}`);
  const gap = apart.length ? `only ${list(apart)}` : '';
  let same = '';
  if (equal.length && !big) same = `It is a small update: the same ${list(equal)}${gap ? `, with ${gap} between them` : ''}.`;
  else if (equal.length) same = `The ${list(equal)} ${equal.length > 1 ? 'are' : 'is'} the same${gap ? `, with ${gap} between them` : ''}.`;
  else if (gap) same = `There is ${gap} between them.`;
  const dearer = newer === c.a ? g.price.a - g.price.b : g.price.b - g.price.a;
  const price = g.price.real ? `; the ${g.price.word} is $${Math.abs(dearer)} ${dearer > 0 ? 'higher' : 'lower'}` : '';
  const changed = u ? `What really changed is ${u.key}${price}.` : '';
  return (big ? [first, changed, same] : [first, same, changed]).filter(Boolean);
}

// ---------------------------------------------------------------------------------------------------------------------
// The sections below it
// ---------------------------------------------------------------------------------------------------------------------

const sizeNote = (g: Gaps) => (g.weight.sameSize ? (g.weight.a.size === SAMPLE ? "men's sample size" : g.weight.a.size) : null);

function differentLines(a: Shoe, b: Shoe, g: Gaps, curated: string[]): string[] {
  const out = [...curated];
  const fa = factsFor(a);
  const fb = factsFor(b);
  if (kindOf(a) !== kindOf(b)) out.push(`Made for: ${KIND_LABEL[kindOf(a)].toLowerCase()} (${a.model}) against ${KIND_LABEL[kindOf(b)].toLowerCase()} (${b.model}).`);
  if (g.supported.length === 1) out.push(`Support: the ${g.supported[0].model} has built-in side support. The ${(g.supported[0] === a ? b : a).model} is a neutral shoe.`);
  if (g.plated.length === 1) out.push(`Plate: the ${g.plated[0].model} has ${plateWord(g.plated[0]) === 'carbon plate' ? 'a carbon plate' : 'stiff rods'} in the midsole. The ${(g.plated[0] === a ? b : a).model} lists none.`);
  if (g.stack && (g.stack.heelReal || g.stack.foreReal))
    out.push(`Foam height: ${num(g.stack.a.heel)} mm under the heel and ${num(g.stack.a.forefoot)} mm under the forefoot in the ${a.model}, against ${num(g.stack.b.heel)} and ${num(g.stack.b.forefoot)} mm in the ${b.model}.`);
  if (g.cushion) out.push(`Cushion: ${g.cushion.a} for the ${a.model} and ${g.cushion.b} for the ${b.model} on our own 10-point scale, which is not a lab measurement.`);
  if (g.drop.real) out.push(`Drop (how much higher the heel sits than the toes): ${num(a.dropMM)} mm in the ${a.model}, ${num(b.dropMM)} mm in the ${b.model}.`);
  if (g.weight.real)
    out.push(
      g.weight.sameSize
        ? `Weight: ${g.weight.a.grams} g against ${g.weight.b.grams} g (${sizeNote(g)}). The ${g.weight.lighter.model} is ${num(g.weight.grams)} g lighter per shoe.`
        : `Weight: ${g.weight.a.grams} g (${g.weight.a.size}) against ${g.weight.b.grams} g (${g.weight.b.size}). ${g.weight.otherSize ? 'The makers weighed different sizes' : 'The sizes may differ'}, so read the gap as a rough guide.`,
    );
  if (g.foam === 'new' && !curated.some((x) => /^Foam/.test(x))) out.push(`Foam: ${fa!.foams!.map(foamWord).join(' with ')} in the ${a.model}, ${fb!.foams!.map(foamWord).join(' with ')} in the ${b.model}. A foam name does not tell you which one you will like, so try both on if you can.`);
  if (g.price.real) out.push(`${cap(g.price.word)}: $${g.price.a} for the ${a.model}, $${g.price.b} for the ${b.model}. Shops often charge less.`);
  if (hasWide(a) !== hasWide(b) && (hasWide(a) === true || hasWide(b) === true)) {
    const [yes, no] = hasWide(a) === true ? [a, b] : [b, a];
    out.push(`Width: the ${yes.model} comes in wide sizes. ${hasWide(no) === null ? `We could not confirm a wide ${no.model}.` : `We found only a standard width for the ${no.model}.`}`);
  }
  return out;
}

function sameLines(a: Shoe, b: Shoe, g: Gaps): string[] {
  const out: string[] = [];
  const foams = factsFor(a)?.foams;
  if (g.foam === 'same' && foams) out.push(`Foam: ${foams.map(foamWord).join(' with ')} in both.`);
  if (g.foam === 'part' && foams) out.push(`Main foam: ${foams[0]} in both.`);
  if (g.stack && !g.stack.heelReal && !g.stack.foreReal)
    out.push(`Foam height: ${num(g.stack.a.heel)}/${num(g.stack.a.forefoot)} mm and ${num(g.stack.b.heel)}/${num(g.stack.b.forefoot)} mm${g.stack.a.heel === g.stack.b.heel && g.stack.a.forefoot === g.stack.b.forefoot ? '.' : ', which is close.'}`);
  if (!g.drop.real) out.push(g.drop.diff === 0 ? `Drop: ${num(a.dropMM)} mm in both.` : `Drop: ${num(a.dropMM)} and ${num(b.dropMM)} mm, a tiny gap.`);
  if (g.weight.tiny)
    out.push(g.weight.grams === 0 ? `Weight: ${g.weight.a.grams} g in both (${sizeNote(g)}).` : `Weight: ${g.weight.a.grams} g and ${g.weight.b.grams} g (${sizeNote(g)}). A gap of ${num(g.weight.grams)} g is tiny.`);
  else if (!g.weight.real)
    out.push(`Weight: ${g.weight.a.grams} g (${g.weight.a.size}) and ${g.weight.b.grams} g (${g.weight.b.size}). ${g.weight.otherSize ? 'They are for different sizes' : 'We cannot tell whether both are for the same size'}, so do not choose on weight.`);
  if (!g.price.real) out.push(g.price.diff === 0 ? `${cap(g.price.word)}: $${g.price.a} for both.` : `${cap(g.price.word)}: $${g.price.a} and $${g.price.b}, a small gap.`);
  if (g.plated.length === 2) out.push('Plate: both have a stiff plate or rods in the midsole.');
  if (g.supported.length === 2) out.push('Support: both have built-in side support.');
  if (hasWide(a) === true && hasWide(b) === true) out.push('Width: both come in wide sizes.');
  return out;
}

function feelLines(a: Shoe, b: Shoe, g: Gaps, isUpdate: boolean, curated: string[]): string[] {
  const out: string[] = [];
  const sameFoam = g.drop.diff === 0 ? 'Same foam and same drop' : 'Same foam';
  if (g.foam === 'same' && g.plated.length === 1) out.push(`${sameFoam}, so the ${plateWord(g.plated[0])} should make most of the difference.`);
  else if (g.foam === 'same' && g.cushion && g.cushion.step > 1) out.push(`${sameFoam}, but the ${g.cushion.more.model} has more cushion, so expect it to feel softer.`);
  else if (g.foam === 'same') out.push(`${sameFoam}, so expect ${isUpdate ? 'the same basic' : 'a similar'} feel underfoot.`);
  if (g.foam === 'part') out.push('The main foam is the same, so expect a familiar feel with a difference where the second foam sits.');
  if (isUpdate && (g.foam === 'new' || (g.foam === 'unknown' && curated.some((x) => /^Foam/.test(x))))) out.push('The foam has changed, so do not expect the new one to feel like the old one.');
  if (g.foam !== 'same' && g.cushion && g.cushion.step > 1) out.push(`The ${g.cushion.more.model} has clearly more cushion, so expect more padding between you and the ground.`);
  if (g.stack && (g.stack.heelReal || g.stack.foreReal)) {
    const where = g.stack.heelReal && g.stack.foreReal ? 'under the whole foot' : g.stack.heelReal ? 'under the heel' : 'under the forefoot';
    out.push(`The ${g.stack.more.model} puts more foam between you and the road ${where}.`.replace('the road', a.terrain.includes('trail') && b.terrain.includes('trail') ? 'the ground' : 'the road'));
  }
  if (g.drop.real) out.push(`The ${g.drop.lower.model} sits flatter from heel to toe. If you are used to a higher drop, give it a few short runs first.`);
  if (g.weight.real && g.weight.sameSize) out.push(`${num(g.weight.grams)} g less per shoe counts more on fast days than on easy ones.`);
  else if (g.weight.real) out.push(`The ${g.weight.lighter.model} should feel lighter on the foot, even if the makers weighed different sizes.`);
  for (const s of g.plated.length === 1 ? g.plated : []) out.push(`The ${plateWord(s)} make${plateWord(s) === 'carbon plate' ? 's' : ''} the ${s.model} stiffer, which suits quick running more than slow miles.`);
  if (g.plated.length === 2) out.push('Both are stiff underfoot. They are built for speed, not for slow miles.');
  if (g.supported.length === 1) out.push(`The ${g.supported[0].model} guides the foot from the side. Some runners like that, others find it in the way.`);
  if (out.length === 0) out.push('The figures are too close to predict a difference in feel. Fit will decide, so try both on if you can.');
  out.push("This follows from the makers' figures. We did not run the two side by side for this page.");
  return out;
}

function neitherLines(a: Shoe, b: Shoe, g: Gaps): AnswerLine[] {
  const out: AnswerLine[] = [];
  const both = (t: (s: Shoe) => boolean) => t(a) && t(b);
  const trail = (s: Shoe) => s.terrain.includes('trail');
  if (both((s) => !trail(s))) out.push({ text: 'You run on mud, rocks or steep trails. Both are road shoes.', link: { label: 'See trail shoes', to: 'best-running-shoes/trail' } });
  if (both((s) => trail(s) && !s.terrain.includes('road'))) out.push({ text: 'You run mostly on roads. Both are trail shoes.', link: { label: 'See everyday road shoes', to: 'best-running-shoes/daily-trainer' } });
  if (both((s) => kindOf(s) === 'race')) out.push({ text: 'You want one pair for all your running. Both are race shoes, and those usually wear out faster.', link: { label: 'See everyday shoes', to: 'best-running-shoes/daily-trainer' } });
  if (g.supported.length === 0 && both((s) => !trail(s) && kindOf(s) !== 'race')) out.push({ text: 'You want built-in side support. Neither has it.', link: { label: 'See support shoes', to: 'best-running-shoes/stability' } });
  if (g.supported.length === 2) out.push({ text: 'You do not want side support. Both have it.', link: { label: 'See neutral everyday shoes', to: 'best-running-shoes/daily-trainer' } });
  if (both((s) => !trail(s) && ['daily', 'max-cushion', 'stability'].includes(kindOf(s)))) out.push({ text: 'You want a shoe for race day. Neither is built for that.', link: { label: 'See marathon shoes', to: 'best-running-shoes/marathon' } });
  if (both((s) => hasWide(s) !== true)) out.push({ text: 'You need a wide size. We could not confirm one for either shoe.' });
  if (Math.min(g.price.a, g.price.b) >= 130) out.push({ text: `You want to spend about $100. Both have a ${g.price.word} well above that.`, link: { label: 'See budget shoes', to: 'best-running-shoes/budget' } });
  return out.slice(0, 4);
}

function noteLines(a: Shoe, b: Shoe): AnswerLine[] {
  const out: AnswerLine[] = [];
  for (const [s, other] of [[a, b], [b, a]]) {
    const newer = getNewerVersion(s);
    if (newer && newer.id === other.id) out.push({ text: `The ${s.model} has the lower model number. Compare local prices and fit.` });
    else if (newer) out.push({ text: `The ${s.model} may have a later generation, the ${nameOf(newer)}. Check the release in your market.`, link: shoeDatabase.some(x=>x.id===newer.id) ? { label: `See the ${newer.model}`, to: `shoes/${newer.id}` } : undefined });
    const next = factsFor(s)?.successor;
    const listing = factsFor(s)?.listingNote;
    if (listing) out.push({ text: `The Amazon listing we link for the ${s.model} is the ${listing}.` });
    if (next) out.push({ text: `${next.text}.`, ...(next.review ? { link: { label: 'Read our review', to: next.review } } : {}) });
  }
  return out;
}

function rowsFor(a: Shoe, b: Shoe, g: Gaps): ComparisonRow[] {
  const fa = factsFor(a);
  const fb = factsFor(b);
  const row = (label: string, x: string, y: string, win: 'a' | 'b' | null = null): ComparisonRow => ({ label, a: x, b: y, win });
  const lead = (s: Shoe) => (s === a ? ('a' as const) : ('b' as const));
  const kg = (w: Gaps['weight']['a']) => `${w.grams} g / ${toOz(w.grams)} oz (${w.size})${w.fromMaker ? '' : ' *'}`;
  const st = (s: ReturnType<typeof stackOf>) => (s ? `${num(s.heel)} / ${num(s.forefoot)} mm${s.fromMaker ? '' : ' *'}` : 'Not confirmed');
  const wide = (s: Shoe) => ({ true: 'Yes', false: 'Not listed', null: 'Not confirmed' })[String(hasWide(s)) as 'true' | 'false' | 'null'];
  const rows = [
    row('Made for', KIND_LABEL[kindOf(a)], KIND_LABEL[kindOf(b)]),
    row("Weight, maker's figure", kg(g.weight.a), kg(g.weight.b), g.weight.real && g.weight.sameSize ? lead(g.weight.lighter) : null),
  ];
  if (stackOf(a) || stackOf(b)) rows.push(row('Foam height, heel / forefoot', st(stackOf(a)), st(stackOf(b))));
  rows.push(row('Heel-to-toe drop', `${num(a.dropMM)} mm`, `${num(b.dropMM)} mm`));
  if (fa?.foams || fb?.foams) rows.push(row('Foam', fa?.foams?.join(' + ') ?? 'Not confirmed', fb?.foams?.join(' + ') ?? 'Not confirmed'));
  if (g.plated.length) rows.push(row('Plate or rods', fa?.plate ?? 'None listed', fb?.plate ?? 'None listed'));
  rows.push(
    row('Cushioning (our 1–10 scale)', `${a.cushioning}/10`, `${b.cushioning}/10`, a.cushioning === b.cushioning ? null : a.cushioning > b.cushioning ? 'a' : 'b'),
    row(g.price.word === 'list price' ? "List price, maker's US site" : 'Launch price', `$${g.price.a}`, `$${g.price.b}`, g.price.real ? lead(g.price.cheaper) : null),
    row('Wide sizes', wide(a), wide(b)),
    row('Terrain', a.terrain.join(', '), b.terrain.join(', ')),
    row('Side support', hasSupport(a) ? 'Yes' : 'No, neutral', hasSupport(b) ? 'Yes' : 'No, neutral'),
    row('Best distances', a.bestDistances.join(', '), b.bestDistances.join(', ')),
  );
  return rows;
}

// ---------------------------------------------------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------------------------------------------------

const cache = new Map<string, ComparisonAnswer>();

export function comparisonAnswer(c: ResolvedComparison): ComparisonAnswer {
  const hit = cache.get(c.slug);
  if (hit) return hit;
  const { a, b } = c;
  const g = measure(a, b);
  const v = versions(a, b);
  const answer: ComparisonAnswer = {
    type: v ? 'update' : 'rivals',
    short: v ? shortUpdate(c, v[0], v[1], g) : shortRivals(c, g),
    differentTitle: v ? `What changed in the ${v[1].model}` : 'What is really different',
    different: differentLines(a, b, g, c.pair.update?.changes ?? []),
    same: sameLines(a, b, g),
    feel: feelLines(a, b, g, !!v, c.pair.update?.changes ?? []),
    neither: neitherLines(a, b, g),
    notes: noteLines(a, b),
    rows: rowsFor(a, b, g),
    sources: [a, b].map((s) => {
      const f = factsFor(s);
      if (!f) return { label: `${nameOf(s)}: our shoe catalog` };
      const checked = shopConfirms(f);
      const note = [f.source.url ? '' : 'page since removed', checked.length ? `${list(checked)} also checked at ${f.shop!.name}, a US running shop` : ''].filter(Boolean).join('; ');
      return { label: `${nameOf(s)} on the ${s.brand} site`, url: f.source.url, ...(note ? { note } : {}) };
    }),
    reviews: [a, b].flatMap((s) => {
      const f = factsFor(s);
      return [...(f?.review ? [{ label: `${nameOf(s)} review`, to: f.review }] : []), ...(f?.alsoRead ? [{ label: f.alsoRead.label, to: f.alsoRead.url }] : [])];
    }),
  };
  cache.set(c.slug, answer);
  return answer;
}

export const COMPARISON_TABLE_NOTE = `Weight, foam and list price are the makers' own figures, read in ${FACTS_CHECKED_LABEL}. Drop, launch price, terrain and distances come from our shoe catalog, and so does any figure marked *.`;

/** Questions buyers type, answered from the same figures. Shown on the page and in its FAQ data. */
export function comparisonFaqs(c: ResolvedComparison): { question: string; answer: string }[] {
  const { a, b } = c;
  const g = measure(a, b);
  const v = versions(a, b);
  const answer = comparisonAnswer(c);
  const w = g.weight;
  const faqs = [
    {
      question: v ? `Is the ${nameOf(v[1])} worth it over the ${v[0].model}?` : `Should I buy the ${nameOf(a)} or the ${nameOf(b)}?`,
      answer: answer.short.join(' '),
    },
    {
      question: `Which is lighter, the ${a.model} or the ${b.model}?`,
      answer: `The ${nameOf(a)} is listed at ${w.a.grams} g (${w.a.size}) and the ${nameOf(b)} at ${w.b.grams} g (${w.b.size}). ${
        w.sameSize ? (w.grams === 0 ? 'They weigh the same.' : w.tiny ? `That is ${num(w.grams)} g apart, which is tiny.` : `The ${w.lighter.model} is ${num(w.grams)} g lighter per shoe.`) : 'Those may not be for the same size, so treat a small gap as a tie.'
      }`,
    },
    {
      question: `Which costs less, the ${a.model} or the ${b.model}?`,
      answer: `The ${g.price.word} is ${g.price.diff === 0 ? `$${g.price.a} for both` : `$${g.price.a} for the ${nameOf(a)} and $${g.price.b} for the ${nameOf(b)}`}. Shop prices change, so check the current price in your size before you buy.`,
    },
  ];
  const wa = hasWide(a);
  const wb = hasWide(b);
  if (wa !== null || wb !== null) {
    const say = (s: Shoe, x: boolean | null) => (x === true ? `The ${s.model} comes in wide sizes.` : x === false ? `We found only a standard width for the ${s.model}.` : `We could not confirm a wide ${s.model}.`);
    faqs.push({ question: `Do the ${a.model} and the ${b.model} come in wide sizes?`, answer: wa === true && wb === true ? 'Yes, both come in wide sizes. Not every color does, so check your size first.' : `${say(a, wa)} ${say(b, wb)}` });
  }
  return faqs;
}

/** Title and description that say in plain English what the page answers. */
export function comparisonMeta(c: ResolvedComparison): { title: string; description: string } {
  const { a, b } = c;
  const g = measure(a, b);
  const isUpdate = !!versions(a, b);
  const short = a.brand !== b.brand ? nameOf(b) : isUpdate ? shortModel(b.model, a.model) : b.model;
  const versus = `${nameOf(a)} vs ${short}`;
  const endings = isUpdate ? [': Is the New One Worth It?', ': Worth the Upgrade?'] : [': Which One Should You Buy?', ': Which One to Buy?', ': Which to Buy?'];
  const title = [...endings.map((x) => versus + x), versus].find((t) => t.length <= 60) ?? versus;

  const facts: string[] = [];
  if (isUpdate) {
    if (g.foam === 'same') facts.push('same foam');
    if (g.foam === 'new') facts.push('new foam');
    if (g.drop.diff === 0) facts.push('same drop');
    if (g.weight.sameSize) facts.push(g.weight.grams === 0 ? 'same weight' : g.weight.tiny ? `${num(g.weight.grams)} g apart` : `${num(g.weight.grams)} g lighter`);
  } else {
    if (g.stack && (g.stack.heelReal || g.stack.foreReal)) facts.push(`${num(g.stack.a.heel)}/${num(g.stack.a.forefoot)} or ${num(g.stack.b.heel)}/${num(g.stack.b.forefoot)} mm of foam`);
    facts.push(g.weight.a.grams === g.weight.b.grams ? `both ${g.weight.a.grams} g` : `${g.weight.a.grams} or ${g.weight.b.grams} g`);
    facts.push(g.drop.diff === 0 ? `${num(a.dropMM)} mm drop in both` : `${num(a.dropMM)} or ${num(b.dropMM)} mm drop`);
  }
  const ask = `${nameOf(a)} or ${short}?`;
  const end = isUpdate ? 'What really changed, who should pay for the new one and when the old one is the better buy.' : 'Who should buy which, what feels different and who should skip both.';
  for (let n = facts.length; n >= 0; n--) {
    const d = `${ask}${n ? ` ${cap(facts.slice(0, n).join(', '))}.` : ''} ${end}`;
    if (d.length <= 158) return { title, description: d };
  }
  return { title, description: `${ask} ${end}` };
}

/**
 * Comparisons a reader of this one is likely to want next: the same shoe against another, then the same shoe line,
 * then the same kind of shoe.
 */
export function relatedComparisons(c: ResolvedComparison, limit = 6): ResolvedComparison[] {
  const ids = [c.a.id, c.b.id];
  const family = (s: Shoe) => { const p = parseModel(s); return `${p.brand} ${p.family}`; };
  const families = [family(c.a), family(c.b)];
  const kinds = [kindOf(c.a), kindOf(c.b)];
  const score = (o: ResolvedComparison) =>
    [o.a, o.b].reduce((n, s) => n + (ids.includes(s.id) ? 10 : families.includes(family(s)) ? 6 : 0) + (kinds.includes(kindOf(s)) ? 2 : 0), 0);
  const all = getAllComparisons();
  const here = Math.max(0, all.findIndex((o) => o.slug === c.slug));
  return all
    .map((o, i) => ({ o, n: score(o), away: (i - here + all.length) % all.length }))
    .filter(({ o }) => o.slug !== c.slug)
    .sort((x, y) => y.n - x.n || x.away - y.away)
    .slice(0, limit)
    .map((x) => x.o);
}
