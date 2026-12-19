/**
 * Shoe wear check: how worn the runner's current shoe probably is, and when to
 * replace it. Pure and rule-based (no AI service, no network): every number
 * shown in the quiz and on the result page comes from here.
 *
 * Lifespans are typical ranges, not guarantees; real wear depends on body
 * weight, gait, surface and foam. The database has no foam field, so road
 * shoes other than race and tempo models use the shorter, more cautious range.
 */
import type { Shoe } from './shoe-database';
import type { QuizAnswers } from './quiz-data';

export const KM_PER_MI = 1.609344;

export type WearClassKey = 'eva_daily' | 'supercritical' | 'race_plated' | 'trail';

/** Typical lifespan ranges in km (industry estimates). */
export const WEAR_CLASSES: Record<WearClassKey, { label: string; min: number; max: number }> = {
  eva_daily: { label: 'road daily trainer', min: 500, max: 800 },
  supercritical: { label: 'tempo / speed shoe', min: 650, max: 900 },
  race_plated: { label: 'carbon-plated race shoe', min: 200, max: 400 },
  trail: { label: 'trail shoe', min: 480, max: 720 },
};

export type WearTier = 'green' | 'amber' | 'red';

export interface WearCheck {
  tier: WearTier;
  wearClass: WearClassKey;
  classLabel: string;
  range: { min: number; max: number };
  /** Expected lifespan after adjustments, km. */
  lifespanKm: number;
  adjustments: { label: string; pct: number }[];
  loggedKm: number;
  wearPct: number;
  remainingKm: number;
  /** null when weekly distance is 0. */
  weeksRemaining: number | null;
  /** ISO date (YYYY-MM-DD) when the shoe reaches its expected lifespan, null when weekly distance is 0. */
  replaceBy: string | null;
  /** Distance (km) at which to look again: 70% of lifespan while green, else null. */
  nextCheckKm: number | null;
  headline: string;
  advice: string;
}

/** Largest distance the quiz accepts for a current shoe, km (also the cap when a shared link is decoded). */
export const MAX_SHOE_KM = 5000;

export function wearClassForShoe(shoe: Pick<Shoe, 'category'>): WearClassKey {
  if (shoe.category === 'trail') return 'trail';
  if (shoe.category === 'race') return 'race_plated';
  if (shoe.category === 'speed') return 'supercritical';
  return 'eva_daily';
}

export const tierForPct = (pct: number): WearTier => (pct >= 90 ? 'red' : pct >= 70 ? 'amber' : 'green');

export const kmToMi = (km: number) => km / KM_PER_MI;
export const miToKm = (mi: number) => mi * KM_PER_MI;

/** "320 km (199 mi)" */
export const formatDistance = (km: number) => `${Math.round(km)} km (${Math.round(kmToMi(km))} mi)`;

const addDaysIso = (from: Date, days: number) => {
  const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + Math.round(days));
  return d.toISOString().slice(0, 10);
};

/** "12 March 2027" from an ISO date, independent of the visitor's locale and time zone. */
export function formatIsoDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${d} ${months[m - 1]} ${y}`;
}

/**
 * Wear estimate for `shoe` after `loggedKm`, using the quiz's terrain and weekly
 * distance (km). `today` is injectable for tests.
 */
export function checkWear(
  shoe: Pick<Shoe, 'category' | 'terrain'>,
  loggedKm: number,
  answers: Pick<QuizAnswers, 'terrain' | 'weeklyMileage'>,
  today: Date = new Date(),
): WearCheck {
  const wearClass = wearClassForShoe(shoe);
  const { label: classLabel, min, max } = WEAR_CLASSES[wearClass];
  const logged = Math.max(0, Math.min(MAX_SHOE_KM, loggedKm));

  const adjustments: { label: string; pct: number }[] = [];
  if (answers.terrain === 'track') adjustments.push({ label: 'mostly track running', pct: 5 });
  if (answers.terrain === 'trail' && wearClass !== 'trail' && !shoe.terrain.includes('trail')) {
    adjustments.push({ label: 'a road shoe used on trails', pct: -10 });
  }

  const midpoint = (min + max) / 2;
  const factor = 1 + adjustments.reduce((sum, a) => sum + a.pct, 0) / 100;
  const lifespanKm = Math.round(Math.min(max, Math.max(min, midpoint * factor)));

  const wearPct = Math.floor(logged * 1000 / lifespanKm) / 10;
  const tier = tierForPct(wearPct);
  const remainingKm = Math.max(0, lifespanKm - logged);
  const weekly = Math.max(0, answers.weeklyMileage);
  const weeksRemaining = weekly > 0 ? Math.round((remainingKm / weekly) * 10) / 10 : null;
  const replaceBy = weeksRemaining === null ? null : addDaysIso(today, weeksRemaining * 7);
  const nextCheckKm = tier === 'green' ? Math.round(lifespanKm * 0.70) : null;

  const weeksText =
    weeksRemaining === null ? '' : weeksRemaining < 1 ? ', under a week at your weekly distance' : `, about ${Math.round(weeksRemaining)} week${Math.round(weeksRemaining) === 1 ? '' : 's'} at ${weekly} km a week`;

  let headline: string;
  let advice: string;
  if (tier === 'green') {
    headline = wearPct < 50 ? `About ${wearPct}% worn: plenty of life left` : `About ${wearPct}% worn: past halfway, still good`;
    advice = `Roughly ${formatDistance(remainingKm)} to go${weeksText}. Keep running in them and check again at ${formatDistance(nextCheckKm!)}.`;
  } else if (tier === 'amber') {
    headline = `About ${wearPct}% worn: time to get the next pair`;
    advice = `Roughly ${formatDistance(remainingKm)} left${weeksText}. Cushioning fades gradually, so start alternating with a new pair now and move fully across over 2 to 4 weeks.`;
  } else {
    headline = remainingKm > 0 ? `About ${wearPct}% worn: due for replacement` : `About ${wearPct}% worn: past its typical lifespan`;
    advice =
      'Move long runs and workouts to a new pair now. These can stay in use for short easy runs or walking until the new pair feels broken in (2 to 3 runs).';
  }

  return {
    tier,
    wearClass,
    classLabel,
    range: { min, max },
    lifespanKm,
    adjustments,
    loggedKm: Math.round(logged),
    wearPct,
    remainingKm: Math.round(remainingKm),
    weeksRemaining,
    replaceBy,
    nextCheckKm,
    headline,
    advice,
  };
}

/** One-line method note shown under every estimate. */
export function wearMethodNote(w: WearCheck): string {
  const adj = w.adjustments.length
    ? `, adjusted for ${w.adjustments.map((a) => `${a.label} (${a.pct > 0 ? '+' : ''}${a.pct}%)`).join(' and ')}`
    : '';
  return `Estimate based on the typical ${w.range.min}–${w.range.max} km lifespan of a ${w.classLabel}${adj}, so about ${w.lifespanKm} km. Body weight, gait and surface change this. Retire them sooner if the midsole looks creased or compressed, the outsole is worn through, or new aches appear.`;
}
