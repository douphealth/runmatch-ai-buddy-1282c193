/** Apply constraints before scoring, preserve ties and offer up to two distinct alternatives. */
import type { QuizAnswers } from './quiz-data';
import { getTriage, hasReportedInjury, needsWideShoe } from './safety';
import { scoreShoes, TIE_MARGIN, type ScoredShoe } from './scoring-engine';
import { shoeDatabase, type Shoe } from './shoe-database';
import { allowsVariant, variantFor } from './catalog';
import { askOnce, reflectsPreference, type TieQuestion } from './tie-question';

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
  question?:TieQuestion;
  choice?:string;
  originalTied?:number;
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

const RUNNING_ROLES: Record<string, Shoe['category'][]> = {
  walk: ['daily', 'max-cushion', 'stability', 'hybrid'],
  easy: ['daily', 'max-cushion', 'stability', 'hybrid'],
  moderate: ['daily', 'max-cushion', 'stability', 'hybrid'],
  tempo: ['speed'],
  race: ['race', 'speed'],
};

function fitsSurface(shoe: Shoe, terrain: string): boolean {
  if (terrain === 'trail') return shoe.category === 'trail' && shoe.terrain.includes('trail');
  if(terrain==='mixed')return shoe.terrain.includes('road') && shoe.terrain.includes('trail');
  if(terrain==='track')return shoe.terrain.includes('track');
  return terrain==='road' && shoe.terrain.includes('road');
}

function fitsProfile(shoe:Shoe, a:QuizAnswers) {
  const fit=a.fitProfile;
  if(fit && (fit.width==='standard'||fit.width==='narrow') && (needsWideShoe(a)||fit.toeRoom))return false;
  return !fit || allowsVariant(variantFor(shoe.id,fit),fit);
}

function fitsRole(shoe: Shoe, answers: QuizAnswers): boolean {
  if (answers.terrain === 'trail') return true;
  const cautious = hasReportedInjury(answers);
  const roles = cautious ? RUNNING_ROLES.easy : RUNNING_ROLES[answers.paceGoal] ?? RUNNING_ROLES.moderate;
  // Road-to-trail shoes that keep category 'trail' still suit everyday mixed-surface use when tagged for both road and trail.
  const mixedRoadTrail = answers.terrain === 'mixed' && shoe.category === 'trail' && shoe.terrain.includes('road') && shoe.terrain.includes('trail') && roles.includes('hybrid');
  if (!roles.includes(shoe.category) && !mixedRoadTrail) return false;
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
 * middle of the tied group (the safest pair to start trying on), then a stable ID. Commission is not an input.
 */
function orderTie(tied: ScoredShoe[], answers: QuizAnswers): ScoredShoe[] {
  const mid = { c: median(tied.map((t) => t.shoe.cushioning)), d: median(tied.map((t) => t.shoe.dropMM)), w: median(tied.map((t) => t.shoe.weightGrams)) };
  const off = (s: Shoe) => Math.abs(s.cushioning - mid.c) / 2 + Math.abs(s.dropMM - mid.d) / 4 + Math.abs(s.weightGrams - mid.w) / 40;
  const liked = new Set(answers.brand.map((b) => b.toLowerCase()));
  const brand = (s: Shoe) => (liked.has(s.brand.toLowerCase()) ? 0 : 1);
  return [...tied].sort((a, b) =>
    brand(a.shoe) - brand(b.shoe) || off(a.shoe) - off(b.shoe) || a.shoe.id.localeCompare(b.shoe.id));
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
  return out.sort((a, b) => b.size - a.size);
}

const EMPTY: Shortlist = { stop: true, picks: [], tied: 0, eligible: 0, notes: [] };

export function compute(answers: QuizAnswers, inventory:Shoe[]=shoeDatabase): Shortlist {
  if (getTriage(answers).stop) return EMPTY;
  const notes: string[] = [];
  const wide = needsWideShoe(answers) || !!answers.fitProfile?.toeRoom || answers.fitProfile?.width==='wide';
  const surface = answers.terrain;
  const pool = scoreShoes(answers,{candidates: inventory.filter(s=>fitsSurface(s,surface) &&
    fitsRole(s,answers) && (!wide || s.widthOptions) && fitsProfile(s, answers))});
  if (!pool.length) return { stop:false, picks:[], tied:0, eligible:0,
    notes:['No reliable match for this surface, use, width and US launch budget. Check another range or review your fit details.'] };

  const current = inventory.find(s=>s.id===answers.currentShoe);
  const likesIt = current && !answers.currentShoeIssues?.some(i=>i!=='none');
  const group = pool.filter(s => pool[0].score - s.score < TIE_MARGIN);
  const question = askOnce(group.map(s=>s.shoe),answers);
  const choice = question?.options.find(o=>o.value===answers.preference);
  const tiedGroup = choice ? group.filter(s=>reflectsPreference(s.shoe,choice.value)) : group;
  const ordered = orderTie(tiedGroup, answers);
  const familiar = likesIt && ordered.find(s=>s.shoe.id===current.id);
  const first = familiar || ordered[0];
  const keep = familiar ? {current:familiar.shoe} : undefined;
  if (likesIt && !keep && fitsSurface(current,surface) && fitsRole(current,answers) && fitsProfile(current,answers) && (!wide || current.widthOptions))
    notes.push('If your current pair is still comfortable and in good condition, keeping it is an option.');
  if(choice)notes.push(`You preferred ${choice.label.toLowerCase()}. ${tiedGroup.length} of the original ${group.length} close matches meet that preference. Scores did not change.`);
  if(answers.fitProfile?.heelHold)notes.push('You want a secure heel. Heel hold is unknown for these pairs. Check for lift at the heel while walking before you decide.');
  if(answers.fitProfile?.toeRoom)notes.push('We looked for a wide option. Toe shape still needs an in-person check.');
  if (answers.brand.length && !keep && !answers.brand.some((b) => b.toLowerCase() === first.shoe.brand.toLowerCase())) {
    const asked = answers.brand.map((b) => shoeDatabase.find((s) => s.brand.toLowerCase() === b.toLowerCase())?.brand ?? b.replace(/(^|\s)\S/g, (c) => c.toUpperCase())).join(' or ');
    notes.push(`No ${asked} shoe in our list fits your other answers as well as the first pick.`);
  }
  if (surface === 'trail' && answers.pronation === 'overpronation') notes.push('We list no trail shoe with built-in side support, so that answer did not change the result.');
  if (surface === 'track') notes.push('No track spikes are listed. Picks are non-spike running shoes suited to smooth synthetic tracks; for spiked events, check a specialist track spike.');

  const walking = answers.paceGoal === 'walk';
  const picks: ShortlistPick[] = [{ scored: first, role: 'first', label: 'Start with this one', difference: '', chooseIf: '' }];
  const usedIds = new Set([first.shoe.id]);
  const add = (scored: ScoredShoe, c: Omit<Contrast, 'size'>) => {
    picks.push({ scored, role: c.role, label: c.label, difference: c.difference, chooseIf: c.chooseIf });
    usedIds.add(scored.shoe.id);

  };

  // Keep the entire shortlist within the same hard constraints. Never pad it with lookalikes.
  const floor = pool[0].score - 0.14;
  const issues = answers.currentShoeIssues ?? [];
  const cautious = hasReportedInjury(answers);
  const others = pool.filter(s=>s.score >= floor && s.shoe.id!==first.shoe.id &&
    (!choice || reflectsPreference(s.shoe,choice.value)));
  const value = others.filter(s=>s.shoe.priceUSD <= first.shoe.priceUSD-10)
    .sort((a,b)=>a.shoe.priceUSD-b.shoe.priceUSD || b.score-a.score)[0];
  if(value) add(value,{role:'cheaper',label:'Best value by launch price',
    difference:`${first.shoe.priceUSD-value.shoe.priceUSD} USD lower launch MSRP`,
    chooseIf:'a lower starting price matters and the current shop price confirms the saving'});
  const options = others.filter(s=>!usedIds.has(s.shoe.id)).flatMap(s=>
    contrasts(first.shoe,s.shoe,walking).filter(c=>c.role!=='cheaper' &&
      !(c.role==='firmer' && (answers.feel==='soft'||issues.includes('too-firm'))) &&
      !(c.role==='softer' && (answers.feel==='firm'||issues.includes('too-soft'))) &&
      !(cautious && c.role.endsWith('drop'))).map(c=>({s,c})));
  const alternative = options.sort((a,b)=>b.s.score-a.s.score || b.c.size-a.c.size || a.s.shoe.id.localeCompare(b.s.shoe.id))[0];
  if(alternative)add(alternative.s,alternative.c);
  return {stop:false,picks,tied:tiedGroup.length,eligible:pool.length,notes,keep,question,choice:choice?.label,originalTied:group.length};
}

const cache = new Map<string, Shortlist>();

/** Same answers, same shortlist. Cached in memory because the result page asks for many "what if" variants. */
export function buildShortlist(answers: QuizAnswers): Shortlist {
  const key = JSON.stringify([answers.terrain, answers.paceGoal, answers.weeklyMileage, answers.distance, answers.feel, answers.footType, answers.pronation, answers.injuries, answers.brand, answers.budget, answers.currentShoe, answers.currentShoeIssues,answers.preference,answers.fitProfile]);
  const hit = cache.get(key);
  if (hit) return hit;
  const made = compute(answers);
  if (cache.size > 80) cache.clear();
  cache.set(key, made);
  return made;
}

/** "14 shoes fit your answers about equally well" and how the first was chosen. Empty when there is a clear winner. */
export function tieSentence(list: Shortlist): string {
  if (list.tied < 2) return '';
  if(list.keep)return `${list.tied} shoes fit about equally well. We start with the one you already like.`;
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
    return { ...w, available:!!top, shoe: top && top.id !== now ? top : undefined };
  }).filter(w=>w.available);
}

// ---------------------------------------------------------------------------
// Rotation
// ---------------------------------------------------------------------------

export interface ShoeRotation {
  primary: ScoredShoe | null;
  speed: ScoredShoe | null;
  longRun: ScoredShoe | null;
}

/** A second and third pair, only when the weekly distance or goal gives them a job. */
export function buildRotation(answers: QuizAnswers): ShoeRotation {
  const list = buildShortlist(answers);
  const primary = list.picks[0]?.scored;
  if (!primary) return {primary:null,speed:null,longRun:null};
  const scored = scoreShoes(answers);
  const cautious = hasReportedInjury(answers);
  const wide = needsWideShoe(answers) || answers.fitProfile?.width==='wide' || !!answers.fitProfile?.toeRoom;
  const trail = answers.terrain === 'trail';
  const ok = (s: ScoredShoe) => s.shoe.id !== primary.shoe.id && fitsProfile(s.shoe,answers) && fitsSurface(s.shoe, answers.terrain) && (!wide || s.shoe.widthOptions);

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
