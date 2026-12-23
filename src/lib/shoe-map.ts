/**
 * The data behind the drawn shoe on the result page: which part of the shoe each answer shaped, how much it counted,
 * and the outline of the drawing itself. The outline is computed from the shoe's own numbers (cushioning, heel drop,
 * surface, width, support), so two shoes that differ on paper look different on screen. It is a diagram, not a
 * picture of the model.
 */
import { quizSteps, type QuizAnswers } from './quiz-data';
import { needsWideShoe } from './safety';
import type { FactorKey, ScoredShoe } from './scoring-engine';
import type { Shoe } from './shoe-database';
import type { AnswerKey } from './shortlist';
import { cushionWord, kindOf } from './recommendation-engine';

export type PartId = 'sole' | 'foam' | 'heel' | 'toes' | 'side' | 'job';

export interface ShoePart {
  id: PartId;
  name: string;
  /** What the visitor answered, in their words. */
  said: string;
  /** What this shoe has. */
  has: string;
  /** Points out of 100 this answer controls. 0 = shown for information, not scored. */
  points: number;
  why: string;
  /** Answers that can be changed from this part. */
  keys: AnswerKey[];
}

const optionLabel = (stepId: string, value: string | undefined) =>
  quizSteps.find((s) => s.id === stepId)?.options?.find((o) => o.value === value)?.label;

const quote = (s: string | undefined, fallback: string) => (s ? s : fallback);

export const dropWord = (mm: number) => (mm <= 0 ? 'flat' : mm <= 4 ? 'low' : mm <= 8 ? 'medium' : 'raised');

/** The six parts, for one shoe and one set of answers. */
export function getShoeParts(scored: ScoredShoe, answers: QuizAnswers): ShoePart[] {
  const { shoe } = scored;
  const points = (...keys: FactorKey[]) =>
    Math.round(100 * scored.factors.filter((f) => keys.includes(f.key)).reduce((sum, f) => sum + f.weight, 0));
  const wide = needsWideShoe(answers);
  const surface = shoe.terrain.includes('trail') ? (shoe.terrain.includes('road') ? 'road and easy trails' : 'trails') : shoe.terrain.includes('track') ? 'road and track' : 'road';
  const support = !shoe.pronation.includes('neutral') || shoe.category === 'stability';

  return [
    {
      id: 'sole',
      name: 'Sole',
      said: quote(optionLabel('terrain', answers.terrain), 'Road'),
      has: `Made for ${surface}`,
      points: points('terrain'),
      why: 'Grip is the one thing a shoe cannot fake, so your surface counts more than any other single answer.',
      keys: ['terrain'],
    },
    {
      id: 'foam',
      name: 'Foam',
      said: `${quote(optionLabel('feel', answers.feel), 'Not sure')}, ${answers.weeklyMileage} km a week`,
      has: `${cushionWord(shoe.cushioning)}, ${shoe.cushioning} out of 10 on our scale`,
      points: points('feel', 'mileage'),
      why: 'Comfort is the best guide we have. The foam is what you feel first, so your taste decides here.',
      keys: ['feel'],
    },
    {
      id: 'heel',
      name: 'Heel height',
      said: 'We did not ask',
      has: `${shoe.dropMM} mm higher than the front (${dropWord(shoe.dropMM)})`,
      points: 0,
      why: 'No heel height is proven better for everyone, so it does not move the score. A big change from your current shoes can load your calves or knees differently. Change slowly.',
      keys: [],
    },
    {
      id: 'toes',
      name: 'Toe room',
      said: answers.injuries.includes('bunion') ? 'A sore toe joint that needs room' : quote(optionLabel('footType', answers.footType), 'Regular'),
      has: shoe.widthOptions ? 'Sold in regular and wide' : 'Regular width only',
      points: points('footType'),
      why: wide
        ? 'A shoe that pinches is the wrong shoe, so every pick here is listed in wide sizes.'
        : 'Only width counts. Arch height is not scored: trials found no benefit from choosing shoes by it.',
      keys: ['footType'],
    },
    {
      id: 'side',
      name: 'Side support',
      said: quote(optionLabel('pronation', answers.pronation), 'Not sure'),
      has: support ? 'Built-in side support' : 'Neutral, no extra support',
      points: points('pronation'),
      why: 'Kept small on purpose. In trials with thousands of people, choosing shoes by foot type made little or no difference to injuries.',
      keys: ['pronation'],
    },
    {
      id: 'job',
      name: 'The job',
      said: `${quote(optionLabel('paceGoal', answers.paceGoal), 'Everyday training')}${answers.paceGoal !== 'walk' && answers.distance && answers.distance !== 'mixed' ? `, ${optionLabel('distance', answers.distance)}` : ''}`,
      has: kindOf(shoe).replace(/^./, (c) => c.toUpperCase()) + `, ${shoe.weightGrams} g`,
      points: points('pace', 'distance'),
      why: 'A race shoe is a poor walking shoe, and the other way round. The whole shoe follows from what you do in it.',
      keys: ['paceGoal'],
    },
  ];
}

export interface ShoeShape {
  upper: string;
  midsole: string;
  outsole: string;
  rail: string;
  laces: string[];
  /** Heel and forefoot foam heights, for the drop ruler. */
  heelTop: number;
  foreTop: number;
  support: boolean;
}

/** Side view, toe to the right, in a 640 × 340 box. The ground is at y = 300. */
export function shoeShape(shoe: Pick<Shoe, 'cushioning' | 'dropMM' | 'terrain' | 'category' | 'widthOptions' | 'pronation'>): ShoeShape {
  const base = 288;
  const fore = 22 + (Math.min(10, Math.max(3, shoe.cushioning)) - 3) * 6; // 22 to 64 px
  const heel = fore + Math.max(0, shoe.dropMM) * 2.4;
  const h = base - heel;
  const f = base - fore;
  const lug = shoe.terrain.includes('trail') ? (shoe.terrain.includes('road') ? 6 : 12) : 2;
  const toe = shoe.widthOptions ? 60 : 52;
  const n = (x: number) => Math.round(x * 10) / 10;

  const midsole = `M 88 ${n(h + 4)} C 70 ${n(h + heel * 0.45)} 78 ${base - 6} 108 ${base} L 420 ${base} C 490 ${base} 540 ${base - 8} 582 ${base - 34} C 596 ${n(base - 46)} 592 ${n(f - 16)} 574 ${n(f - 18)} C 520 ${n(f - 4)} 470 ${n(f)} 410 ${n(f)} C 320 ${n(f)} 260 ${n(h + 2)} 170 ${n(h)} C 140 ${n(h)} 110 ${n(h)} 88 ${n(h + 4)} Z`;
  const upper = `M 96 ${n(h + 2)} C 84 ${n(h - 44)} 88 ${n(h - 92)} 98 ${n(h - 122)} C 102 ${n(h - 136)} 122 ${n(h - 136)} 128 ${n(h - 122)} C 142 ${n(h - 88)} 186 ${n(h - 82)} 214 ${n(h - 106)} C 222 ${n(h - 124)} 232 ${n(h - 150)} 252 ${n(h - 146)} C 272 ${n(h - 142)} 300 ${n(h - 112)} 336 ${n((h + f) / 2 - 88)} C 384 ${n(f - toe - 20)} 440 ${n(f - toe - 8)} 500 ${n(f - toe)} C 548 ${n(f - toe + 8)} 582 ${n(f - 40)} 578 ${n(f - 16)} C 520 ${n(f - 2)} 470 ${n(f + 2)} 410 ${n(f + 2)} C 320 ${n(f + 2)} 260 ${n(h + 4)} 170 ${n(h + 2)} C 145 ${n(h + 2)} 120 ${n(h + 2)} 96 ${n(h + 2)} Z`;

  // Lugs: the same number of points for every shoe, so one outline can move smoothly into another.
  const teeth = 14;
  const from = 112;
  const to = 520;
  const step = (to - from) / teeth;
  let bottom = '';
  for (let i = teeth - 1; i >= 0; i--) {
    const x = from + i * step;
    const lift = (px: number) => (px > 440 ? (px - 440) * 0.16 : 0);
    const y = (px: number, d: number) => n(base + 6 + d - lift(px));
    bottom += ` L ${n(x + step * 0.86)} ${y(x + step * 0.86, lug)} L ${n(x + step * 0.24)} ${y(x + step * 0.24, lug)} L ${n(x)} ${y(x, 0)}`;
  }
  const outsole = `M 100 ${base - 3} L 420 ${base - 1} C 490 ${base - 1} 540 ${base - 9} 584 ${base - 34} L 582 ${base - 22} C 566 ${base - 12} 540 ${base - 5} 520 ${n(base + 6 - 80 * 0.16)}${bottom} C 104 ${base + 4} 98 ${base + 1} 100 ${base - 3} Z`;

  const mid = (h + f) / 2;
  const rail = `M 118 ${n(h + 4)} C 190 ${n(h - 26)} 250 ${n(mid - 30)} 330 ${n(mid - 4)} C 280 ${n(mid + 14)} 180 ${n(h + 18)} 118 ${n(h + 4)} Z`;
  const laces = [0, 1, 2, 3].map((i) => {
    const x = 262 + i * 27;
    const y = n(h - 132 + i * 15 + (i * (f - h)) / 8);
    return `M ${x} ${y} q -15 9 -21 ${22 - i}`;
  });
  return { upper, midsole, outsole, rail, laces, heelTop: n(h), foreTop: n(f), support: !shoe.pronation.includes('neutral') || shoe.category === 'stability' };
}

/** "Softer foam, 3 mm lower heel, 20 g lighter": what you see when the drawing changes. */
export function describeChange(from: Shoe, to: Shoe): string {
  const out: string[] = [];
  const c = to.cushioning - from.cushioning;
  const d = to.dropMM - from.dropMM;
  const w = to.weightGrams - from.weightGrams;
  if (c) out.push(c > 0 ? 'softer foam' : 'firmer foam');
  if (d) out.push(`${Math.abs(d)} mm ${d > 0 ? 'higher' : 'lower'} heel`);
  if (Math.abs(w) >= 10) out.push(`${Math.abs(w)} g ${w > 0 ? 'heavier' : 'lighter'}`);
  if (to.terrain.includes('trail') && !from.terrain.includes('trail')) out.push('more grip');
  if (!to.terrain.includes('trail') && from.terrain.includes('trail')) out.push('smoother sole');
  const text = out.length ? out.join(', ') : 'almost the same on paper';
  return text.charAt(0).toUpperCase() + text.slice(1);
}
