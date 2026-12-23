/**
 * Turns scores into an answer a person can use.
 *
 * Scoring says how well each shoe fits. Many shoes end up practically equal, so this module
 *  1. drops shoes that cannot do the job (wrong surface, wrong role, no wide size when one is needed, superseded model),
 *  2. treats scores within TIE_MARGIN as a tie and says so,
 *  3. picks one clear starting point from the tie by a published rule, never by commission,
 *  4. fills the other four places with shoes that differ in a way the visitor can feel or see.
 */
import type { QuizAnswers } from './quiz-data';
import { getPriceTier } from './price-tier';
import { getTriage, hasReportedInjury, needsWideShoe } from './safety';
import { scoreShoes, TIE_MARGIN, type ScoredShoe } from './scoring-engine';
import { shoeDatabase, type Shoe } from './shoe-database';
import { getNewerVersion } from './shoe-insights';

export type PickRole = 'first' | 'softer' | 'firmer' | 'lighter' | 'lower-drop' | 'higher-drop' | 'cheaper' | 'support' | 'faster' | 'brand' | 'same-kind' | 'above-range';

export interface ShortlistPick {
  scored: ScoredShoe;
  role: PickRole;
  /** Short label, e.g. "Softer". */
  label: string;
  /** The difference from the first pick, in numbers a visitor can check. */
  difference: string;
  /** When to choose it instead of the first pick. */
  chooseIf: string;
}

export interface Shortlist {
  /** True when the visitor should see a clinician first: no shoes are offered. */
  stop: boolean;
  picks: ShortlistPick[];
  /** How many shoes fit about equally well, the first pick included. */
  tied: number;
  /** How many shoes could do the job at all. */
  eligible: number;
  /** Honest notes when an answer could not be met. */
  notes: string[];
  /** The shoe they already like, when keeping it is the best advice. */
  keep?: { current: Shoe; successor?: Shoe };
}

const name = (s: Shoe) => `${s.brand} ${s.model}`;
const RUNNING_ROLES: Record<string, Shoe['category'][]> = {
  walk: ['daily', 'max-cushion', 'stability', 'hybrid'],
  easy: ['daily', 'max-cushion', 'stability', 'hybrid'],
  moderate: ['daily', 'max-cushion', 'stability', 'hybrid'],
  tempo: ['speed'],
  race: ['race', 'speed'],
};

function fitsSurface(shoe: Shoe, terrain: string): boolean {
  if (terrain === 'trail') return shoe.category === 'trail';
  return shoe.terrain.includes('road');
}

function fitsRole(shoe: Shoe, answers: QuizAnswers): boolean {
  if (answers.terrain === 'trail') return true;
  const cautious = hasReportedInjury(answers);
  const roles = cautious ? RUNNING_ROLES.easy : RUNNING_ROLES[answers.paceGoal] ?? RUNNING_ROLES.moderate;
  if (!roles.includes(shoe.category)) return false;
  // Support shoes are offered to people who asked for support, not as a surprise.
  return shoe.category !== 'stability' || answers.pronation === 'overpronation';
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * The published tie-break: a favorite brand first, then the shoe whose cushioning, drop and weight are closest to the
 * middle of the tied group (the safest pair to start trying on), then the newer model. Commission is not an input.
 */
function orderTie(tied: ScoredShoe[], answers: QuizAnswers): ScoredShoe[] {
  const mid = { c: median(tied.map((t) => t.shoe.cushioning)), d: median(tied.map((t) => t.shoe.dropMM)), w: median(tied.map((t) => t.shoe.weightGrams)) };
  const off = (s: Shoe) => Math.abs(s.cushioning - mid.c) / 2 + Math.abs(s.dropMM - mid.d) / 4 + Math.abs(s.weightGrams - mid.w) / 40;
  const liked = new Set(answers.brand.map((b) => b.toLowerCase()));
  const brand = (s: Shoe) => (liked.has(s.brand.toLowerCase()) ? 0 : 1);
  return [...tied].sort((a, b) =>
    brand(a.shoe) - brand(b.shoe) || off(a.shoe) - off(b.shoe) || b.shoe.year - a.shoe.year || a.shoe.id.localeCompare(b.shoe.id));
}

interface Contrast { role: PickRole; label: string; chooseIf: string; difference: string; size: number }

const grams = (n: number) => `${Math.abs(n)} g ${n < 0 ? 'lighter' : 'heavier'}`;

/** Every way `other` differs from `first` that a person could notice, biggest first. */
function contrasts(first: Shoe, other: Shoe, walking: boolean): Contrast[] {
  const cush = other.cushioning - first.cushioning;
  const drop = other.dropMM - first.dropMM;
  const weight = other.weightGrams - first.weightGrams;
  const facts = [
    cush ? `cushioning ${other.cushioning}/10 instead of ${first.cushioning}/10` : '',
    drop ? `heel drop ${other.dropMM} mm instead of ${first.dropMM} mm` : '',
    Math.abs(weight) >= 10 ? grams(weight) : '',
  ].filter(Boolean);
  const say = (lead: string) => {
    const rest = facts.filter((f) => !lead.includes(f));
    const text = [lead, ...rest].filter(Boolean).join(', ');
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
  const out: Contrast[] = [];
  const cat = other.category !== first.category;
  // Next to a race shoe, a speed trainer is not "faster": it is the one for the weekly fast sessions.
  if (first.category === 'race' && other.category === 'speed')
    out.push({ role: 'faster', label: 'For fast training days', size: 3, difference: say(''), chooseIf: 'you want it for your weekly fast sessions too, not only for race day' });
  else if (cat && (other.category === 'speed' || other.category === 'race'))
    out.push({ role: 'faster', label: 'Faster', size: 3, difference: say(''), chooseIf: 'you want a second, quicker pair for fast days' });
  if (cat && other.category === 'stability')
    out.push({ role: 'support', label: 'More side support', size: 2.6, difference: say(''), chooseIf: 'a regular shoe feels wobbly when you try it' });
  if (cush >= 1) out.push({ role: 'softer', label: 'Softer', size: cush + (cat ? 0.5 : 0), difference: say(''), chooseIf: 'the first pick feels hard under your heel or forefoot' });
  if (cush <= -1) out.push({ role: 'firmer', label: 'Firmer', size: -cush, difference: say(''), chooseIf: 'the first pick feels mushy or unsteady' });
  if (weight <= -20) out.push({ role: 'lighter', label: 'Lighter', size: -weight / 25, difference: say(grams(weight)), chooseIf: 'the first pick feels heavy on your foot' });
  if (drop <= -3) out.push({ role: 'lower-drop', label: 'Lower heel', size: -drop / 4, difference: say(`heel drop ${other.dropMM} mm instead of ${first.dropMM} mm`), chooseIf: `your current ${walking ? 'shoes are' : 'pair is'} already flat and you like that` });
  if (drop >= 3) out.push({ role: 'higher-drop', label: 'Higher heel', size: drop / 4, difference: say(`heel drop ${other.dropMM} mm instead of ${first.dropMM} mm`), chooseIf: 'you are used to a raised heel' });
  const t1 = getPriceTier(first.priceUSD);
  const t2 = getPriceTier(other.priceUSD);
  if (t2.tier !== t1.tier && other.priceUSD <= first.priceUSD - 20)
    out.push({ role: 'cheaper', label: 'Costs less', size: (first.priceUSD - other.priceUSD) / 25, difference: say(`launch price ${t2.range.replace(' MSRP', '')} instead of ${t1.range.replace(' MSRP', '')}`), chooseIf: 'you would rather spend less; a higher price does not mean a better fit' });
  return out.sort((a, b) => b.size - a.size);
}

const EMPTY: Shortlist = { stop: true, picks: [], tied: 0, eligible: 0, notes: [] };

function compute(answers: QuizAnswers): Shortlist {
  if (getTriage(answers).stop) return EMPTY;
  const notes: string[] = [];
  const wide = needsWideShoe(answers);
  const surface = answers.terrain === 'trail' ? 'trail' : 'road';
  const usable = (list: ScoredShoe[]) => list.filter((s) => fitsSurface(s.shoe, answers.terrain) && !s.newerVersion);
  const inBudget = usable(scoreShoes(answers));
  const anyBudget = answers.budget.length ? usable(scoreShoes(answers, { ignoreBudget: true })) : inBudget;
  const role = (s: ScoredShoe) => fitsRole(s.shoe, answers);
  const width = (s: ScoredShoe) => !wide || s.shoe.widthOptions;

  // Give way in this order: role, then budget. A wide size is never given up silently.
  let pool = inBudget.filter((s) => role(s) && width(s));
  if (!pool.length) {
    pool = inBudget.filter((s) => width(s) && s.shoe.category !== 'race' && s.shoe.category !== 'speed');
    if (pool.length) notes.push(`We list no ${answers.paceGoal === 'race' ? 'race' : 'fast'} shoe at the launch price you chose${wide ? ' in a wide size' : ''}. These are everyday shoes. They will do the job, but they are not built for speed.`);
  }
  if (!pool.length) {
    pool = anyBudget.filter((s) => role(s) && width(s)).sort((a, b) => a.shoe.priceUSD - b.shoe.priceUSD).slice(0, 12).sort((a, b) => b.score - a.score);
    if (pool.length) notes.push(`We list no ${surface} shoe${wide ? ' with wide sizes' : ''} at the launch price you chose. These are the closest in price, so check what shops charge today.`);
  }
  if (!pool.length) {
    pool = anyBudget.filter(width);
    notes.push('We list no shoe that does exactly this job in the width you need. Treat these as a starting point.');
  }
  if (!pool.length) return { stop: false, picks: [], tied: 0, eligible: 0, notes };
  pool = [...pool].sort((a, b) => b.score - a.score);

  const tiedGroup = pool.filter((s) => pool[0].score - s.score < TIE_MARGIN);
  const ordered = orderTie(tiedGroup, answers);
  let first = ordered[0];

  // Someone who likes their pair should hear that first.
  let keep: Shortlist['keep'];
  const current = answers.currentShoe ? shoeDatabase.find((s) => s.id === answers.currentShoe) : undefined;
  const likesIt = current && !(answers.currentShoeIssues ?? []).some((i) => i !== 'none');
  if (current && likesIt && fitsSurface(current, answers.terrain) && (!wide || current.widthOptions) && !(hasReportedInjury(answers) && ['race', 'speed'].includes(current.category))) {
    const successor = getNewerVersion(current);
    keep = { current, successor };
    const hit = scoreShoes(answers, { ignoreBudget: true }).find((s) => s.shoe.id === (successor ?? current).id);
    if (hit) {
      first = hit;
      if (answers.budget.length && !inBudget.some((s) => s.shoe.id === hit.shoe.id)) notes.push(`The ${name(hit.shoe)} had a launch price (${getPriceTier(hit.shoe.priceUSD).range}) outside the range you chose. It is first because you already like it.`);
    }
  }
  if (answers.brand.length && !keep && !answers.brand.some((b) => b.toLowerCase() === first.shoe.brand.toLowerCase())) {
    const asked = answers.brand.map((b) => shoeDatabase.find((s) => s.brand.toLowerCase() === b.toLowerCase())?.brand ?? b.replace(/(^|\s)\S/g, (c) => c.toUpperCase())).join(' or ');
    notes.push(`No ${asked} shoe in our list fits your other answers as well as the first pick.`);
  }
  if (surface === 'trail' && answers.pronation === 'overpronation') notes.push('We list no trail shoe with built-in side support, so that answer did not change the result.');

  const walking = answers.paceGoal === 'walk';
  const picks: ShortlistPick[] = [{ scored: first, role: 'first', label: 'Start with this one', difference: '', chooseIf: '' }];
  const usedIds = new Set([first.shoe.id]);
  const usedRoles = new Set<PickRole>();
  const usedBrands = new Set([first.shoe.brand]);
  const add = (scored: ScoredShoe, c: Omit<Contrast, 'size'>) => {
    picks.push({ scored, role: c.role, label: c.label, difference: c.difference, chooseIf: c.chooseIf });
    usedIds.add(scored.shoe.id);
    usedRoles.add(c.role);
    usedBrands.add(scored.shoe.brand);
  };

  // Alternatives must still be sensible shoes for this person. Cheaper ones may come from below the chosen range.
  const floor = pool[0].score - 0.14;
  const cap = Math.max(...pool.map((s) => s.shoe.priceUSD));
  const seen = new Set<string>();
  const others = [...pool, ...anyBudget.filter((s) => role(s) && width(s) && s.shoe.priceUSD < cap)]
    .filter((s) => s.score >= floor && s.shoe.id !== first.shoe.id && !seen.has(s.shoe.id) && !!seen.add(s.shoe.id));
  const issues = answers.currentShoeIssues ?? [];
  const cautious = hasReportedInjury(answers);
  const wanted = (r: PickRole) =>
    !(r === 'firmer' && (answers.feel === 'soft' || issues.includes('too-firm')))
    && !(r === 'softer' && (answers.feel === 'firm' || issues.includes('too-soft')))
    // With pain or after an injury we do not suggest a different heel height.
    && !(cautious && (r === 'lower-drop' || r === 'higher-drop'));
  const likedBrand = (s: ScoredShoe) => answers.brand.some((b) => b.toLowerCase() === s.shoe.brand.toLowerCase());
  const options = others.flatMap((s) => contrasts(first.shoe, s.shoe, walking).filter((c) => wanted(c.role)).map((c) => ({ s, c })));

  if (answers.brand.length) {
    const liked = pool.find((s) => !usedIds.has(s.shoe.id) && likedBrand(s));
    if (liked && !likedBrand(first))
      add(liked, { role: 'brand', label: `Your brand: ${liked.shoe.brand}`, difference: contrasts(first.shoe, liked.shoe, walking)[0]?.difference || 'Very similar on paper', chooseIf: `${liked.shoe.brand} shoes have fitted you well before` });
  }

  // Second place: the clearest different KIND of shoe that still suits the answers (how it feels or what it is for, not
  // just price or a few grams). Then one shoe for each remaining difference.
  const sameKind = new Set<PickRole>(['cheaper', 'lighter']);
  const best = (skip: (r: PickRole) => boolean) => options
    .filter(({ s, c }) => !usedIds.has(s.shoe.id) && !usedRoles.has(c.role) && !skip(c.role))
    .map((o) => ({ ...o, value: Math.min(o.c.size, 3) + (likedBrand(o.s) ? 1.2 : usedBrands.has(o.s.shoe.brand) ? -0.8 : 0) + (o.s.score - floor) * 6 }))
    .sort((a, b) => b.value - a.value || a.s.shoe.id.localeCompare(b.s.shoe.id))[0];
  while (picks.length < 5) {
    const next = (picks.length === 1 && best((r) => sameKind.has(r))) || best(() => false);
    if (!next) break;
    add(next.s, next.c);
  }
  for (const s of [...ordered, ...pool]) {
    if (picks.length >= 5) break;
    if (usedIds.has(s.shoe.id) || (usedBrands.has(s.shoe.brand) && pool.some((p) => !usedIds.has(p.shoe.id) && !usedBrands.has(p.shoe.brand)))) continue;
    add(s, { role: 'same-kind', label: `Same idea from ${s.shoe.brand}`, difference: contrasts(first.shoe, s.shoe, walking)[0]?.difference || 'Very similar on paper', chooseIf: 'the first pick does not fit the shape of your foot; every brand fits a little differently' });
  }
  // Very few shoes meet the answers: show the nearest ones above the chosen price, and say that is what they are.
  if (picks.length < 3) {
    for (const s of anyBudget.filter((x) => role(x) && width(x) && x.shoe.priceUSD > cap).sort((a, b) => a.shoe.priceUSD - b.shoe.priceUSD || b.score - a.score)) {
      if (picks.length >= 3) break;
      if (usedIds.has(s.shoe.id)) continue;
      add(s, { role: 'above-range', label: 'Above your price range', difference: `Launch price ${getPriceTier(s.shoe.priceUSD).range}. ${contrasts(first.shoe, s.shoe, walking)[0]?.difference ?? ''}`.trim(), chooseIf: 'the first pick does not fit and you find it on sale' });
    }
  }
  return { stop: false, picks, tied: Math.max(1, tiedGroup.length), eligible: pool.length, notes, keep };
}

const cache = new Map<string, Shortlist>();

/** Same answers, same shortlist. Cached in memory because the result page asks for many "what if" variants. */
export function buildShortlist(answers: QuizAnswers): Shortlist {
  const key = JSON.stringify([answers.terrain, answers.paceGoal, answers.weeklyMileage, answers.distance, answers.feel, answers.footType, answers.pronation, answers.injuries, answers.brand, answers.budget, answers.currentShoe, answers.currentShoeIssues]);
  const hit = cache.get(key);
  if (hit) return hit;
  const made = compute(answers);
  if (cache.size > 80) cache.clear();
  cache.set(key, made);
  return made;
}

/** "14 shoes fit your answers about equally well" and how the first was chosen. Empty when there is a clear winner. */
export function tieSentence(list: Shortlist): string {
  if (list.keep || list.tied < 2) return '';
  return `${list.tied} shoes fit your answers about equally well, so this is a tie. We start with the most middle-of-the-road pair of the group, because it is the easiest one to judge the others against.`;
}

// ---------------------------------------------------------------------------
// "What would change this answer?"
// ---------------------------------------------------------------------------

export type AnswerKey = 'terrain' | 'paceGoal' | 'feel' | 'footType' | 'pronation';

export interface WhatIf {
  key: AnswerKey;
  /** The changed answer. */
  value: string;
  /** "If you ran mostly on trails" */
  text: string;
  /** First pick with that answer, or undefined when it would stay the same. */
  shoe?: Shoe;
}

const WHAT_IF: { key: AnswerKey; value: string; text: string }[] = [
  { key: 'terrain', value: 'trail', text: 'If you were mostly on trails' },
  { key: 'terrain', value: 'road', text: 'If you were mostly on roads' },
  { key: 'paceGoal', value: 'race', text: 'If you wanted them for racing' },
  { key: 'paceGoal', value: 'tempo', text: 'If you wanted them for fast sessions' },
  { key: 'paceGoal', value: 'easy', text: 'If you wanted them for easy running' },
  { key: 'feel', value: 'soft', text: 'If you liked a soft feel' },
  { key: 'feel', value: 'firm', text: 'If you liked a firm feel' },
  { key: 'footType', value: 'wide', text: 'If shoes often pinched your toes' },
  { key: 'pronation', value: 'overpronation', text: 'If you liked side support' },
  { key: 'pronation', value: 'neutral', text: 'If you preferred neutral shoes' },
];

/** Re-runs the real engine with one answer changed at a time. */
export function whatIfs(answers: QuizAnswers): WhatIf[] {
  const now = buildShortlist(answers).picks[0]?.scored.shoe.id;
  if (!now) return [];
  return WHAT_IF.filter((w) => answers[w.key] !== w.value).map((w) => {
    const top = buildShortlist({ ...answers, [w.key]: w.value }).picks[0]?.scored.shoe;
    return { ...w, shoe: top && top.id !== now ? top : undefined };
  });
}

// ---------------------------------------------------------------------------
// Rotation
// ---------------------------------------------------------------------------

export interface ShoeRotation {
  primary: ScoredShoe;
  speed: ScoredShoe | null;
  longRun: ScoredShoe | null;
}

/** A second and third pair, only when the weekly distance or goal gives them a job. */
export function buildRotation(answers: QuizAnswers): ShoeRotation {
  const scored = scoreShoes(answers);
  const list = buildShortlist(answers);
  const primary = list.picks[0]?.scored ?? scored[0];
  const cautious = hasReportedInjury(answers);
  const wide = needsWideShoe(answers);
  const trail = answers.terrain === 'trail';
  const ok = (s: ScoredShoe) => s.shoe.id !== primary.shoe.id && !s.newerVersion && fitsSurface(s.shoe, answers.terrain) && (!wide || s.shoe.widthOptions);

  // Among shoes that score about the same, take the one closest in launch price to the main pair, not the dearest.
  const pickOne = (fits: (s: ScoredShoe) => boolean): ScoredShoe | null => {
    const c = scored.filter((s) => ok(s) && fits(s));
    return c.filter((s) => c[0].score - s.score < 0.05)
      .sort((a, b) => Math.abs(a.shoe.priceUSD - primary.shoe.priceUSD) - Math.abs(b.shoe.priceUSD - primary.shoe.priceUSD) || b.score - a.score || a.shoe.id.localeCompare(b.shoe.id))[0] ?? null;
  };

  let speed: ScoredShoe | null = null;
  if (!cautious && answers.paceGoal !== 'walk' && (answers.weeklyMileage > 30 || answers.paceGoal === 'tempo' || answers.paceGoal === 'race')) {
    speed = pickOne((s) => (trail ? s.shoe.weightGrams <= 275 && s.shoe.weightGrams < primary.shoe.weightGrams - 10 : s.shoe.category === 'speed' || s.shoe.category === 'race'));
  }

  let longRun: ScoredShoe | null = null;
  if (answers.paceGoal !== 'walk' && (answers.weeklyMileage > 40 || ['half-marathon', 'marathon', 'ultra'].includes(answers.distance))) {
    // The long run is the comfortable day, so a race or speed shoe never fills this place.
    longRun = pickOne((s) => s.shoe.id !== speed?.shoe.id && s.shoe.category !== 'race' && s.shoe.category !== 'speed'
      && (s.shoe.category !== 'stability' || answers.pronation === 'overpronation')
      && (s.shoe.category === 'max-cushion' || s.shoe.cushioning >= 8));
  }
  return { primary, speed, longRun };
}
