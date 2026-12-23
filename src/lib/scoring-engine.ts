import { QuizAnswers } from './quiz-data';
import { Shoe, shoeDatabase, getShoeQualityState } from './shoe-database';
import { hasReportedInjury, needsWideShoe } from './safety';
import { getNewerVersion, getWatchOuts, issueFit, similarityToCurrent } from './shoe-insights';

export { buildRotation, type ShoeRotation } from './shortlist';

export type FactorKey =
  | 'terrain'
  | 'distance'
  | 'pronation'
  | 'footType'
  | 'feel'
  | 'budget'
  | 'brand'
  | 'pace'
  | 'mileage'
  | 'familiarity';

/** One line of the transparent "why this scored N%" breakdown. */
export interface FactorScore {
  key: FactorKey;
  label: string;
  /** Normalised share of the final score this factor controls (sums to 1). */
  weight: number;
  /** 0–1 fit of this shoe on this factor. */
  value: number;
}

export interface ScoredShoe {
  shoe: Shoe;
  score: number;
  /** Internal number, for sorting and analytics only. It is never shown: a percentage suggests a precision we do not have. */
  matchPercent: number;
  reasons: string[];
  /** Per-factor contribution, highest impact first. */
  factors: FactorScore[];
  /** Plain-language reasons this shoe may not suit the runner. */
  watchOuts: string[];
  /** Newest version of the same shoe in our database, when this one is outdated. */
  newerVersion?: Shoe;
}

/**
 * Use, comfort and fit lead (72%): terrain, what the shoe is for, feel underfoot, width.
 * Gait gets 5% and arch height 0%, because trials that prescribed shoes by foot shape found little or no
 * difference in injuries (Cochrane 2022; Knapik 2014), with one trial pointing the other way (Malisoux 2016).
 * The former "injury" factor is gone: it scored shoes on a per-condition list that no source supported.
 */
const BASE_WEIGHTS = {
  terrain: 0.24,
  pace: 0.18,
  feel: 0.16,
  footType: 0.14,
  distance: 0.08,
  budget: 0.07,
  mileage: 0.05,
  pronation: 0.05,
  brand: 0.03,
} as const;

/** Published on the methodology page; exported so the page can never disagree with the engine. */
export const SCORING_WEIGHTS = BASE_WEIGHTS;

/** Added when the runner names a shoe they know. It is the most direct comfort signal the quiz can get. */
const FAMILIARITY_WEIGHT = 0.2;
export const SCORING_FAMILIARITY_WEIGHT = FAMILIARITY_WEIGHT;

export const FACTOR_LABELS: Record<FactorKey, string> = {
  terrain: 'Terrain',
  distance: 'Race distance',
  pronation: 'Side support',
  footType: 'Width & toe room',
  feel: 'Feel underfoot',
  budget: 'Budget',
  brand: 'Brand preference',
  pace: 'What you use them for',
  mileage: 'Weekly distance',
  familiarity: 'Feel of your current shoe',
};

/** Previous-generation models lose a little ground to their own successor. */
export const PREVIOUS_GENERATION_PENALTY = 0.03;
/** Shoes whose scores are closer than this are treated, and shown, as a tie. */
export const TIE_MARGIN = 0.03;
/** When pain or a recent injury is reported we steer away from race-day and speed shoes. */
export const INJURY_RACE_PENALTY = 0.15;
export const INJURY_SPEED_PENALTY = 0.05;

function terrainMatch(userTerrain: string, shoe: Shoe): number {
  const shoeTerrain = shoe.terrain;
  if (userTerrain === 'mixed') return shoeTerrain.length > 1 ? 1 : 0.7;
  // A road-to-trail hybrid is a fine trail option but not as good as a dedicated trail shoe on real trail.
  if (userTerrain === 'trail' && shoe.category === 'hybrid') return 0.6;
  if (shoeTerrain.includes(userTerrain as Shoe['terrain'][number])) return 1;
  if (userTerrain === 'track') {
    // No spikes in the database: road racers and speed trainers are what people
    // actually wear for track sessions; heavier trainers are a poor fit.
    if (shoeTerrain.includes('road')) return shoe.category === 'speed' || shoe.category === 'race' ? 0.85 : 0.5;
    return 0.05;
  }
  // Hybrid shoes get partial credit
  if (userTerrain === 'trail' && shoeTerrain.includes('road')) return 0.1;
  if (userTerrain === 'road' && shoeTerrain.includes('trail')) return 0.15;
  return 0;
}

function distanceMatch(userDistance: string, shoeDistances: string[]): number {
  if (userDistance === 'mixed') return shoeDistances.length >= 3 ? 1 : 0.7;
  return shoeDistances.includes(userDistance) ? 1 : 0;
}

function pronationMatch(userPronation: string, shoePronation: string[]): number {
  // Neutral shoes are the usual starting point when gait is unknown, and what an outward roll is matched with.
  if (userPronation === 'unsure' || userPronation === 'underpronation') return shoePronation.includes('neutral') ? 1 : 0.4;
  return shoePronation.includes(userPronation as Shoe['pronation'][number]) ? 1 : 0;
}

/** Only width is scored. Arch height is not: the evidence that it should pick a shoe is weak. */
function widthMatch(wantsWide: boolean, shoe: Shoe): number {
  return wantsWide ? (shoe.widthOptions ? 1 : 0) : 1;
}

/** Preferred feel against our 1–10 cushioning scale (an editorial scale, not a lab measurement). */
export function feelMatch(feel: string | undefined, cushioning: number): number {
  switch (feel) {
    case 'soft': return cushioning >= 8 ? 1 : cushioning === 7 ? 0.7 : cushioning === 6 ? 0.4 : 0.1;
    case 'firm': return cushioning <= 6 ? 1 : cushioning === 7 ? 0.7 : cushioning === 8 ? 0.4 : 0.1;
    case 'balanced': return cushioning === 6 || cushioning === 7 ? 1 : cushioning === 5 || cushioning === 8 ? 0.8 : 0.4;
    default: return cushioning >= 6 && cushioning <= 8 ? 1 : 0.7; // not sure: start in the middle
  }
}

function budgetMatch(userBudgets: string[], price: number): number {
  if (userBudgets.length === 0) return 0.5;
  // Check if price fits any selected budget range
  for (const b of userBudgets) {
    switch (b) {
      case 'under-100': if (price <= 100) return 1; break;
      case '100-150': if (price >= 100 && price <= 150) return 1; break;
      case '150-200': if (price >= 150 && price <= 200) return 1; break;
      case '200-plus': if (price >= 200) return 1; break;
    }
  }
  // Partial match if close
  for (const b of userBudgets) {
    switch (b) {
      case 'under-100': if (price <= 120) return 0.5; break;
      case '100-150': if (price <= 170) return 0.5; break;
      case '150-200': if (price >= 130) return 0.5; break;
      case '200-plus': if (price >= 180) return 0.5; break;
    }
  }
  return 0.1;
}

function brandMatch(userBrands: string[], shoeBrand: string): number {
  if (userBrands.length === 0) return 0.7; // no preference — don't penalize
  return userBrands.some((b) => shoeBrand.toLowerCase() === b.toLowerCase()) ? 1 : 0.3;
}

function paceMatch(userPace: string, shoe: Shoe, userTerrain: string): number {
  // On trail there is no "daily vs speed" trail category: a trail shoe IS the daily shoe, and for tempo/race it is the quick one.
  // Without this a trail runner at a moderate pace scored every trail shoe 0.5 and a road-to-trail hybrid 1.0.
  const category: Shoe['category'] =
    userTerrain === 'trail' && shoe.category === 'trail' ? (userPace === 'tempo' || userPace === 'race' ? 'speed' : 'daily') : shoe.category;
  switch (userPace) {
    case 'walk': return category === 'daily' || category === 'stability' ? 1 : category === 'max-cushion' ? 0.9 : category === 'hybrid' ? 0.8 : category === 'trail' ? 0.6 : 0.1;
    case 'easy': return category === 'daily' || category === 'max-cushion' || category === 'stability' ? 1 : category === 'trail' ? 0.7 : 0.3;
    case 'moderate': return category === 'daily' || category === 'hybrid' || category === 'stability' ? 1 : category === 'max-cushion' ? 0.8 : category === 'speed' ? 0.6 : 0.4;
    case 'tempo': return category === 'speed' ? 1 : category === 'race' ? 0.8 : category === 'hybrid' ? 0.5 : 0.3;
    case 'race': return category === 'race' ? 1 : category === 'speed' ? 0.7 : 0.2;
    default: return 0.5;
  }
}

/** Race shoes are a poor choice for big weekly distances; beginner-friendly models get a small edge at low ones. */
function mileageMatch(weeklyMileage: number, shoe: Shoe): number {
  if (weeklyMileage < 20) return shoe.bestFor.includes('beginner') ? 1 : 0.7;
  if (weeklyMileage > 40) return shoe.category === 'race' ? 0.3 : shoe.category === 'speed' ? 0.7 : 1;
  return shoe.category === 'race' ? 0.6 : 1;
}

const ROLE: Record<Shoe['category'], string> = {
  daily: 'An everyday trainer', speed: 'A light, quick shoe', race: 'A race shoe', trail: 'A trail shoe',
  'max-cushion': 'A very cushioned trainer', stability: 'An everyday trainer with side support', hybrid: 'A road-to-trail shoe',
};
const USE: Record<string, string> = {
  walk: 'walking', easy: 'easy running', moderate: 'everyday training', tempo: 'fast sessions', race: 'race day',
};

/** Fit in words. A word is honest about how rough the score is; a percentage is not. */
export type FitWord = 'Strong fit' | 'Good fit' | 'Compromise';
export const fitWord = (s: Pick<ScoredShoe, 'score'>): FitWord => (s.score >= 0.88 ? 'Strong fit' : s.score >= 0.75 ? 'Good fit' : 'Compromise');

const SHOE_BY_ID = new Map(shoeDatabase.map((s) => [s.id, s]));

function scoreOne(shoe: Shoe, answers: QuizAnswers, current: Shoe | undefined): ScoredShoe {
  const values: Partial<Record<FactorKey, number>> = {
    terrain: terrainMatch(answers.terrain, shoe),
    distance: distanceMatch(answers.distance, shoe.bestDistances),
    // Trail shoes are not made in support versions, so gait does not separate them.
    pronation: answers.terrain === 'trail' && shoe.category === 'trail' ? 1 : pronationMatch(answers.pronation, shoe.pronation),
    footType: widthMatch(needsWideShoe(answers), shoe),
    feel: feelMatch(answers.feel, shoe.cushioning),
    budget: budgetMatch(answers.budget, shoe.priceUSD),
    brand: brandMatch(answers.brand, shoe.brand),
    // After an injury or with pain, everyday shoes are the target whatever pace was chosen.
    pace: paceMatch(hasReportedInjury(answers) && (answers.paceGoal === 'tempo' || answers.paceGoal === 'race') ? 'easy' : answers.paceGoal, shoe, answers.terrain),
    mileage: mileageMatch(answers.weeklyMileage, shoe),
  };

  let weighted = 0;
  for (const key of Object.keys(BASE_WEIGHTS) as (keyof typeof BASE_WEIGHTS)[]) {
    weighted += (values[key] as number) * BASE_WEIGHTS[key];
  }

  // Optional factor: only when the runner told us about a shoe they know.
  let familiarity: number | undefined;
  if (current) {
    const similar = similarityToCurrent(shoe, current);
    const fixes = issueFit(shoe, current, answers.currentShoeIssues ?? []);
    familiarity = similar * 0.65 + fixes * 0.35;
    values.familiarity = familiarity;
    weighted = (weighted + familiarity * FAMILIARITY_WEIGHT) / (1 + FAMILIARITY_WEIGHT);
  }

  const newerVersion = getNewerVersion(shoe);
  let score = weighted;
  if (newerVersion) score -= PREVIOUS_GENERATION_PENALTY;
  if (hasReportedInjury(answers)) {
    if (shoe.category === 'race') score -= INJURY_RACE_PENALTY;
    else if (shoe.category === 'speed') score -= INJURY_SPEED_PENALTY;
  }
  score = Math.max(0, Math.min(1, score));

  // ----- Reasons (why it matched), in the order that matters -----
  const reasons: string[] = [];
  const named = shoe.terrain.includes('trail') ? (shoe.terrain.includes('road') ? 'road and trail' : 'trail') : 'road';
  if (values.terrain === 1) reasons.push(answers.terrain === 'mixed' ? 'Made for more than one surface' : `Built for ${answers.terrain === 'track' ? 'road and track' : named === 'road' ? 'the road' : named === 'trail' ? 'trails' : named}, where you ${answers.paceGoal === 'walk' ? 'walk' : 'run'}`);
  if (values.pace === 1) reasons.push(`${ROLE[shoe.category]}: the right kind for ${USE[answers.paceGoal] ?? 'your use'}`);
  if (values.feel === 1 && answers.feel && answers.feel !== 'unsure') reasons.push(`${answers.feel === 'soft' ? 'Soft' : answers.feel === 'firm' ? 'Firm' : 'Middle-of-the-road'} underfoot, as you asked (${shoe.cushioning}/10 on our scale)`);
  if (needsWideShoe(answers) && values.footType === 1) reasons.push('Listed in wide sizes');
  if (values.distance === 1 && answers.distance !== 'mixed') reasons.push(`Our list marks it for ${answers.distance === '5k' || answers.distance === '10k' ? answers.distance.toUpperCase() : answers.distance.replace('-', ' ')} runs`);
  if (answers.pronation === 'overpronation' && values.pronation === 1) reasons.push('Has the side support you like');
  if (values.budget === 1 && answers.budget.length > 0) reasons.push('Launch price inside the range you chose');
  if (answers.brand.length > 0 && values.brand === 1) reasons.push(`One of your favorite brands`);
  if (current) {
    if (newerVersion === undefined && getNewerVersion(current)?.id === shoe.id) {
      reasons.push(`Newer version of your ${current.brand} ${current.model}`);
    } else if (shoe.id === current.id) {
      reasons.push('The shoe you already run in');
    } else if ((familiarity ?? 0) >= 0.75) {
      reasons.push(`On paper it is close to your ${current.brand} ${current.model}`);
    }
    for (const issue of answers.currentShoeIssues ?? []) {
      if (issue === 'too-firm' && shoe.cushioning > current.cushioning) reasons.push(`Softer than your ${current.model} (${shoe.cushioning}/10 vs ${current.cushioning}/10)`);
      if (issue === 'too-soft' && shoe.cushioning < current.cushioning) reasons.push(`Firmer than your ${current.model} (${shoe.cushioning}/10 vs ${current.cushioning}/10)`);
      if (issue === 'too-heavy' && shoe.weightGrams < current.weightGrams - 10) reasons.push(`Lighter than your ${current.model} (${shoe.weightGrams} g vs ${current.weightGrams} g)`);
      if (issue === 'too-narrow' && shoe.widthOptions) reasons.push('Offered in wider widths');
    }
  }

  // ----- Transparent breakdown, highest contribution first -----
  const totalWeight = (Object.keys(BASE_WEIGHTS) as (keyof typeof BASE_WEIGHTS)[])
    .reduce((s, k) => s + BASE_WEIGHTS[k], 0) + (current ? FAMILIARITY_WEIGHT : 0);
  const factors: FactorScore[] = (Object.keys(values) as FactorKey[]).map((key) => ({
    key,
    label: FACTOR_LABELS[key],
    weight: (key === 'familiarity' ? FAMILIARITY_WEIGHT : BASE_WEIGHTS[key as keyof typeof BASE_WEIGHTS]) / totalWeight,
    value: values[key] as number,
  })).sort((a, b) => b.weight * b.value - a.weight * a.value);

  return {
    shoe,
    score,
    matchPercent: Math.round(score * 100),
    reasons,
    factors,
    watchOuts: getWatchOuts(shoe, answers),
    newerVersion,
  };
}

export function scoreShoes(answers: QuizAnswers, options: { ignoreBudget?: boolean } = {}): ScoredShoe[] {
  const current = answers.currentShoe ? SHOE_BY_ID.get(answers.currentShoe) : undefined;

  return shoeDatabase
    .filter((shoe) => getShoeQualityState(shoe).isRecommendationReady)
    .filter((shoe) => options.ignoreBudget || !answers.budget?.length || budgetMatch(answers.budget, shoe.priceUSD) === 1)
    .map((shoe) => scoreOne(shoe, answers, current))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      // Stable tiebreaker: prefer newer year, then lighter weight
      if (b.shoe.year !== a.shoe.year) return b.shoe.year - a.shoe.year;
      return a.shoe.weightGrams - b.shoe.weightGrams;
    });
}

