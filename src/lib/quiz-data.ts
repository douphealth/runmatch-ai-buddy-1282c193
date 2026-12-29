export interface QuizOption {
  value: string;
  label: string;
  description?: string;
  icon?: string;
}

export interface QuizStep {
  id: string;
  title: string;
  subtitle: string;
  type: 'single' | 'multi' | 'slider' | 'brand-multi' | 'shoe-select';
  options?: QuizOption[];
  sliderConfig?: { min: number; max: number; step: number; unit: string; labels?: string[] };
  image?: string;
  /** Optional steps never block "Next" and are labelled as optional in the UI. */
  optional?: boolean;
  /** Fixed step number sent to analytics, so reports stay comparable when the order on screen changes. */
  trackIndex: number;
}

/**
 * Order follows the evidence: what the shoe is for and how it should feel come first, because those lead the score.
 * Foot shape beyond width, and gait, come later because trials show little benefit from matching shoes to them.
 */
export const quizSteps: QuizStep[] = [
  {
    id: 'terrain',
    trackIndex: 4,
    title: 'Where will you use them?',
    subtitle: 'Pick the surface you are on most often.',
    type: 'single',
    image: '/images/step-terrain.webp',
    options: [
      { value: 'road', label: 'Road', description: 'Pavement, sidewalks, treadmill', icon: 'Route' },
      { value: 'trail', label: 'Trail', description: 'Dirt, rocks, roots', icon: 'Trees' },
      { value: 'track', label: 'Track', description: 'Running track surface', icon: 'CircleDot' },
      { value: 'mixed', label: 'Road and trail', description: 'Pavement plus park paths and easy trails', icon: 'Shuffle' },
    ],
  },
  {
    id: 'paceGoal',
    trackIndex: 5,
    title: 'What will you use them for?',
    subtitle: 'Think of the days you will wear them most, not your best day.',
    type: 'single',
    image: '/images/step-pace.webp',
    options: [
      { value: 'walk', label: 'Walking only', description: 'Walks, errands, long days on your feet', icon: 'Footprints' },
      { value: 'easy', label: 'Easy running', description: 'You can chat while you run. Best if you are new', icon: 'Leaf' },
      { value: 'moderate', label: 'Everyday training', description: 'Steady runs at a comfortable effort', icon: 'Gauge' },
      { value: 'tempo', label: 'Fast sessions', description: 'Tempo runs, short sentences only', icon: 'Flame' },
      { value: 'race', label: 'Racing', description: 'Race day and hard intervals', icon: 'Rocket' },
    ],
  },
  {
    id: 'weeklyMileage',
    trackIndex: 2,
    title: 'How far do you go in a week?',
    subtitle: 'An honest average of the last month is best. Starting from zero is fine.',
    type: 'slider',
    image: '/images/step-mileage.webp',
    sliderConfig: { min: 0, max: 120, step: 5, unit: 'km', labels: ['0 km', '30 km', '60 km', '90 km', '120+ km'] },
  },
  {
    id: 'distance',
    trackIndex: 3,
    title: 'Are you training for a distance?',
    subtitle: 'Choose the one you train for most often.',
    type: 'single',
    image: '/images/step-distance.webp',
    options: [
      { value: 'mixed', label: 'No race / mixed', icon: 'Shuffle', description: 'No goal race, or a bit of everything' },
      { value: '5k', label: '5K', icon: 'Zap', description: '3.1 miles' },
      { value: '10k', label: '10K', icon: 'Activity', description: '6.2 miles' },
      { value: 'half-marathon', label: 'Half Marathon', icon: 'MapPin', description: '13.1 miles' },
      { value: 'marathon', label: 'Marathon', icon: 'Trophy', description: '26.2 miles' },
      { value: 'ultra', label: 'Ultra', icon: 'Mountain', description: '50 km and longer' },
    ],
  },
  {
    id: 'feel',
    trackIndex: 10,
    title: 'What feels good under your feet?',
    subtitle: 'Think of a pair you enjoyed. Comfort is the best guide we have, so this counts a lot.',
    type: 'single',
    image: '/images/hero-shoes.webp',
    options: [
      { value: 'soft', label: 'Soft', description: 'Plush, sinks in a little', icon: 'Leaf' },
      { value: 'balanced', label: 'In between', description: 'Cushioned, but you still feel the ground', icon: 'Gauge' },
      { value: 'firm', label: 'Firm', description: 'Stable, close to the ground', icon: 'Minus' },
      { value: 'unsure', label: 'Not sure', description: 'We start in the middle; you decide when you try them on', icon: 'HelpCircle' },
    ],
  },
  {
    id: 'footType',
    trackIndex: 0,
    title: 'How do shoes usually fit your feet?',
    subtitle: 'Only width changes the result. Arch height is noted, but it does not move a shoe up or down.',
    type: 'single',
    image: '/images/step-foot-type.webp',
    options: [
      { value: 'neutral', label: 'Regular', description: 'Most shoes fit without pinching', icon: 'Footprints' },
      { value: 'wide', label: 'Wide', description: 'Shoes often pinch at the toes or ball of the foot', icon: 'MoveHorizontal' },
      { value: 'flat', label: 'Regular, low arch', description: 'The arch sits close to the floor', icon: 'Minus' },
      { value: 'high-arch', label: 'Regular, high arch', description: 'A clear gap under the midfoot', icon: 'TrendingUp' },
    ],
  },
  {
    id: 'pronation',
    trackIndex: 1,
    title: 'Do you like extra side support?',
    subtitle: 'A small factor: trials found little benefit from choosing shoes by foot type. "Not sure" is a good answer.',
    type: 'single',
    image: '/images/step-pronation.webp',
    options: [
      { value: 'unsure', label: 'Not sure', description: 'We start with neutral shoes, the most common kind', icon: 'HelpCircle' },
      { value: 'neutral', label: 'No, neutral shoes', description: 'You have been comfortable in regular shoes', icon: 'CheckCircle2' },
      { value: 'overpronation', label: 'Yes, support shoes', description: 'You roll inward and feel better with support', icon: 'ArrowDownLeft' },
      { value: 'underpronation', label: 'I roll outward', description: 'Usually matched with neutral shoes', icon: 'ArrowUpRight' },
    ],
  },
  {
    id: 'injuries',
    trackIndex: 6,
    title: 'Anything we should know about your feet or legs?',
    subtitle: 'Choose all that apply. This stays in this browser tab: it is never put in a link, saved or sent to us.',
    type: 'multi',
    image: '/images/step-injury.webp',
    options: [
      { value: 'none', label: 'No, all good', icon: 'ShieldCheck' },
      { value: 'returning', label: 'Coming back after an injury', description: 'Pain-free now, building up again', icon: 'TrendingUp' },
      { value: 'red-flag', label: 'Strong, new or worsening pain', description: 'Or swelling, pain at night, pain for more than 2 weeks, or you cannot put weight on it', icon: 'Activity' },
      { value: 'numb-feet', label: 'Numbness or loss of feeling', description: 'With or without diabetes', icon: 'Zap' },
      { value: 'bunion', label: 'Bunion or sore toe joint', icon: 'Footprints' },
      { value: 'plantar-fasciitis', label: 'Heel or arch pain (plantar fasciitis)', icon: 'Footprints' },
      { value: 'shin-splints', label: 'Shin splints', icon: 'Bone' },
      { value: 'it-band', label: 'IT band pain', icon: 'Move' },
      { value: 'knee-pain', label: 'Knee pain', icon: 'Activity' },
      { value: 'achilles', label: 'Achilles pain', icon: 'Zap' },
    ],
  },
  {
    id: 'brand',
    trackIndex: 7,
    title: 'Any favorite brands?',
    subtitle: 'Only used to separate shoes that fit equally well. Skip it if you have no preference.',
    type: 'brand-multi',
    image: '/images/step-brand.webp',
  },
  {
    id: 'budget',
    trackIndex: 8,
    title: 'What would you like to spend?',
    subtitle: 'Choose one or more US launch MSRP bands. Current prices and local currencies may differ.',
    type: 'multi',
    image: '/images/step-budget.webp',
    options: [
      { value: 'under-100', label: 'Up to $100', description: 'Simple, honest trainers', icon: 'DollarSign' },
      { value: '100-150', label: '$100 – $150', description: 'Most everyday trainers', icon: 'Wallet' },
      { value: '150-200', label: '$150 – $200', description: 'More foam, newer materials', icon: 'Gem' },
      { value: '200-plus', label: '$200+', description: 'Mostly race shoes', icon: 'Crown' },
    ],
  },
  {
    id: 'currentShoe',
    trackIndex: 9,
    title: 'Running in a shoe you already know?',
    subtitle: 'Optional. If you like the pair you have, that is the strongest hint of all.',
    type: 'shoe-select',
    optional: true,
  },
];

/** The steps this visitor sees. Someone who only walks is not asked about race distance. */
export const getQuizSteps = (answers: Pick<QuizAnswers, 'paceGoal'>): QuizStep[] =>
  answers.paceGoal === 'walk' ? quizSteps.filter((s) => s.id !== 'distance') : quizSteps;

/** Shown wherever the page says how long the quiz takes. */
export const QUIZ_LENGTH_LABEL = `${quizSteps.filter((s) => !s.optional).length} questions · about a minute`;

/** Only brands we actually list, so a choice here can always lead to a shoe (checked by a test). */
export const popularBrands = [
  'Nike', 'Adidas', 'Asics', 'Brooks', 'Hoka', 'New Balance', 'Saucony', 'On', 'Mizuno', 'Altra', 'Puma',
  'Topo Athletic', 'Under Armour', 'Salomon', 'Merrell', 'Inov-8', 'NNormal', 'Li-Ning',
];

export interface QuizAnswers {
  fitProfile?: import('./catalog').FitProfile;
  preference?: string;
  footType: string;
  pronation: string;
  weeklyMileage: number;
  distance: string;
  terrain: string;
  paceGoal: string;
  /** Preferred feel underfoot: soft, balanced, firm or unsure. Missing in links made before 2026-12. */
  feel?: string;
  /**
   * Health answers. They stay in memory and in this tab's session storage (see private-answers.ts).
   * They are never part of a link, a title, an email, an analytics event or long-term storage.
   */
  injuries: string[];
  brand: string[];
  budget: string[];
  /** Optional: id of a shoe in our database the runner already knows. */
  currentShoe?: string;
  /** Optional: what they dislike about it (see CURRENT_SHOE_ISSUES). */
  currentShoeIssues?: string[];
  /** Optional: distance already run in the current shoe, km. Drives the wear check (see wear-check.ts). */
  currentShoeKm?: number;
}

export const defaultAnswers: QuizAnswers = {
  footType: '',
  pronation: '',
  weeklyMileage: 30,
  distance: '',
  terrain: '',
  paceGoal: '',
  injuries: [],
  brand: [],
  budget: [],
};

export function generateSlug(answers: QuizAnswers): string {
  const parts = [
    answers.pronation || 'neutral',
    answers.distance || '10k',
    answers.terrain || 'road',
    answers.footType || 'neutral',
  ].map(p => p.toLowerCase().replace(/\s+/g, '-'));
  return parts.join('-');
}

// Reconstruct a complete QuizAnswers object from a slug alone, using sensible
// defaults for unencoded fields. Powers SEO pre-rendering and direct slug
// visits when no ?d= payload is present (e.g. shared search-engine results).
const VALID_PRONATION = new Set(['neutral', 'overpronation', 'underpronation', 'unsure']);
const VALID_DISTANCE = new Set(['5k', '10k', 'half-marathon', 'marathon', 'ultra', 'mixed']);
const VALID_TERRAIN = new Set(['road', 'trail', 'track', 'mixed']);
const VALID_FOOT = new Set(['neutral', 'flat', 'high-arch', 'wide']);

export function answersFromSlug(slug: string | undefined): QuizAnswers | null {
  if (!slug) return null;
  // Slug shape: "{pronation}-{distance}-{terrain}-{footType}"
  // Both distance ("half-marathon") and footType ("high-arch") may contain a
  // hyphen, so we anchor on the known-single-token pronation + terrain.
  const lower = slug.toLowerCase();
  const tokens = lower.split('-').filter(Boolean);
  if (tokens.length < 4) return null;

  const pronation = tokens[0];
  if (!VALID_PRONATION.has(pronation)) return null;

  // footType: try the last 2 tokens joined first (e.g. "high-arch"),
  // otherwise the last single token.
  let footType: string;
  let terrainIdx: number;
  const lastTwo = tokens.slice(-2).join('-');
  if (VALID_FOOT.has(lastTwo)) {
    footType = lastTwo;
    terrainIdx = tokens.length - 3;
  } else if (VALID_FOOT.has(tokens[tokens.length - 1])) {
    footType = tokens[tokens.length - 1];
    terrainIdx = tokens.length - 2;
  } else {
    return null;
  }

  const terrain = tokens[terrainIdx];
  if (!VALID_TERRAIN.has(terrain)) return null;

  const distance = tokens.slice(1, terrainIdx).join('-');
  if (!VALID_DISTANCE.has(distance)) return null;

  // Sensible defaults for fields not encoded in the slug.
  const weeklyMileage = ['marathon', 'ultra'].includes(distance) ? 60
    : distance === 'half-marathon' ? 45
    : distance === '10k' ? 30
    : 20;

  return {
    footType,
    pronation,
    weeklyMileage,
    distance,
    terrain,
    paceGoal: terrain === 'track' ? 'tempo' : 'moderate',
    injuries: [],
    brand: [],
    budget: ['under-100', '100-150', '150-200', '200-plus'],
  };
}

/** The same answers without anything about health. Use this for links, titles, storage and requests. */
export const withoutHealth = (answers: QuizAnswers): QuizAnswers => ({ ...answers, injuries: [] });

/** Encodes answers for a link. Health answers are left out by construction: only the fields listed here are copied. */
export function encodeAnswers(answers: QuizAnswers): string {
  // Drop empty optional fields so links stay short.
  const { footType, pronation, weeklyMileage, distance, terrain, paceGoal, feel, brand, budget, currentShoe, currentShoeIssues, currentShoeKm } = answers;
  const payload: Omit<QuizAnswers, 'injuries'> = { footType, pronation, weeklyMileage, distance, terrain, paceGoal, brand, budget };
  if (feel) payload.feel = feel;
  if (currentShoe) payload.currentShoe = currentShoe;
  if (currentShoeIssues && currentShoeIssues.length > 0) payload.currentShoeIssues = currentShoeIssues;
  if (currentShoe && currentShoeKm && currentShoeKm > 0) payload.currentShoeKm = Math.round(currentShoeKm);
  return btoa(JSON.stringify(payload));
}

const VALID_PACE = new Set(['walk', 'easy', 'moderate', 'tempo', 'race']);
const VALID_FEEL = new Set(['soft', 'balanced', 'firm', 'unsure']);
const VALID_HEALTH = new Set(quizSteps.find((s) => s.id === 'injuries')!.options!.map((o) => o.value));
/** Keeps only known health answers (used when they are read back from this tab's session storage). */
export const cleanHealthAnswers = (v: unknown): string[] => strings(v, (s) => VALID_HEALTH.has(s), VALID_HEALTH.size);
const VALID_BUDGET = new Set(['under-100', '100-150', '150-200', '200-plus']);
const VALID_ISSUE = new Set(['too-firm', 'too-soft', 'too-heavy', 'too-narrow', 'none']);

function strings(v: unknown, keep: (s: string) => boolean, max: number): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && keep(x)).slice(0, max) : [];
}

/**
 * Validates an untrusted `?d=` payload. Returns null when a required field is
 * missing or unknown so the caller falls back to slug-derived answers instead
 * of rendering (or crashing on) garbage from a hand-edited or truncated link.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untrusted JSON from a link; every field is checked below
function sanitizeAnswers(p: any): QuizAnswers | null {
  if (!p || typeof p !== 'object') return null;
  if (!VALID_FOOT.has(p.footType) || !VALID_PRONATION.has(p.pronation)) return null;
  if (!VALID_DISTANCE.has(p.distance) || !VALID_TERRAIN.has(p.terrain) || !VALID_PACE.has(p.paceGoal)) return null;
  const mileage = Number(p.weeklyMileage);
  if (!Number.isFinite(mileage)) return null;

  const out: QuizAnswers = {
    footType: p.footType,
    pronation: p.pronation,
    weeklyMileage: Math.min(200, Math.max(0, Math.round(mileage))),
    distance: p.distance,
    terrain: p.terrain,
    paceGoal: p.paceGoal,
    // Older links carried health answers. They are dropped here, so opening one never shows or re-shares them.
    injuries: [],
    brand: strings(p.brand, (s) => s.length > 0 && s.length <= 40, 12),
    budget: strings(p.budget, (s) => VALID_BUDGET.has(s), 4),
  };
  if (VALID_FEEL.has(p.feel)) out.feel = p.feel;
  if (typeof p.currentShoe === 'string' && /^[a-z0-9-]{1,80}$/.test(p.currentShoe)) out.currentShoe = p.currentShoe;
  const issues = strings(p.currentShoeIssues, (s) => VALID_ISSUE.has(s), 5);
  if (issues.length > 0) out.currentShoeIssues = issues;
  const km = Number(p.currentShoeKm);
  if (out.currentShoe && Number.isFinite(km) && km > 0) out.currentShoeKm = Math.min(5000, Math.round(km));
  return out;
}

export function decodeAnswers(encoded: string): QuizAnswers | null {
  try {
    // A literal "+" in a query string is read back as a space; undo that.
    const parsed = JSON.parse(atob(encoded.replace(/ /g, '+')));
    // Backward compat: convert old string brand/budget to arrays
    if (typeof parsed.brand === 'string') {
      parsed.brand = parsed.brand && parsed.brand !== 'no-preference' ? [parsed.brand] : [];
    }
    if (typeof parsed.budget === 'string') {
      parsed.budget = parsed.budget ? [parsed.budget] : [];
    }
    return sanitizeAnswers(parsed);
  } catch {
    return null;
  }
}
