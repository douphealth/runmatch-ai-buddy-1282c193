/**
 * The words around the answer. Everything here is derived from the shoe that is actually recommended, so the text can
 * never describe one kind of shoe (for example "10–12 mm drop") while the page shows another.
 */
import { DROP_STATEMENT } from './evidence';
import type { QuizAnswers } from './quiz-data';
import { hasReportedInjury, needsWideShoe } from './safety';
import type { Shoe } from './shoe-database';
import { buildShortlist, tieSentence } from './shortlist';

export interface ShoeRecommendation {
  shoeProfile: {
    category: string;
    cushioning: string;
    /** The real drop of the first shoe, with the span of the shortlist. */
    dropRange: string;
    supportType: string;
    summary: string;
  };
  categoryExplanation: string;
  rotation: Array<{ purpose: string; shoeType: string; description: string }>;
  trainingEmphasis: string[];
  whyItWorks: string;
  slug: string;
}

const KIND: Record<Shoe['category'], string> = {
  daily: 'everyday trainer',
  'max-cushion': 'very cushioned trainer',
  stability: 'everyday trainer with side support',
  speed: 'light, quick shoe',
  race: 'race shoe',
  trail: 'trail shoe',
  hybrid: 'road-to-trail shoe',
};
export const kindOf = (shoe: Shoe): string => KIND[shoe.category];

/** Our 1–10 cushioning scale in words. */
export const cushionWord = (c: number): string => (c >= 9 ? 'Very soft' : c === 8 ? 'Soft' : c >= 6 ? 'Medium' : 'Firm');

const USE: Record<string, string> = {
  walk: 'walking', easy: 'easy running', moderate: 'everyday training', tempo: 'fast sessions', race: 'racing',
};
const SURFACE: Record<string, string> = { road: 'on roads', trail: 'on trails', track: 'on the track', mixed: 'on roads and easy trails' };

export const useSentence = (a: QuizAnswers): string => `${USE[a.paceGoal] ?? 'running'} ${SURFACE[a.terrain] ?? ''}`.trim();

function trainingTips(a: QuizAnswers): string[] {
  const tips: string[] = [];
  if (a.paceGoal === 'walk') {
    tips.push('Add time before speed: a few minutes more per walk each week is plenty.');
    tips.push('If you want to start running later, begin with one-minute jogs inside a walk.');
    return tips;
  }
  if (hasReportedInjury(a)) {
    tips.push('Ask the person who treats you when and how much you can run. Start with short, easy runs on flat ground and a rest day between them.');
    tips.push('Change one thing at a time: new shoes, more distance or more speed, never all three in the same week.');
    tips.push('Stop and get advice if pain returns, changes how you run or is still there the next morning.');
    return tips;
  }
  if (a.weeklyMileage < 20) {
    tips.push('Keep most runs easy enough to talk in full sentences, and leave a day between runs at first.');
    tips.push('Walk breaks are fine. Add a little distance only when the last week felt comfortable.');
  } else {
    tips.push('Keep most of your running easy. One faster session a week is enough for many runners; add a second only if you recover well.');
  }
  if (a.distance === 'marathon' || a.distance === 'ultra') tips.push('Build the long run slowly, take an easier week every few weeks, and test race food and race shoes in training first.');
  else if (a.distance === 'half-marathon') tips.push('Build the long run slowly over two to three months, with an easier week every few weeks.');
  if (a.terrain === 'trail') tips.push('On trails, run by effort and time, not pace. Practice on ground like your event.');
  return tips;
}

/** "an 8 mm", "a 10 mm" */
const mm = (n: number) => `${/^(8|11|18)/.test(String(n)) ? 'an' : 'a'} ${n} mm`;

export function generateRecommendation(answers: QuizAnswers): ShoeRecommendation {
  const list = buildShortlist(answers);
  const first = list.picks[0]?.scored.shoe;
  const drops = list.picks.map((p) => p.scored.shoe.dropMM);
  const lo = Math.min(...drops);
  const hi = Math.max(...drops);
  const dropRange = !first ? '' : lo === hi ? `${first.dropMM} mm` : `${first.dropMM} mm (all picks: ${lo}–${hi} mm)`;
  const supportType = first?.category === 'stability' || (first && !first.pronation.includes('neutral')) ? 'Side support' : 'Neutral';
  const wide = needsWideShoe(answers);

  const summary = first
    ? `The ${first.brand} ${first.model} is ${/^[aeiou]/i.test(kindOf(first)) ? 'an' : 'a'} ${kindOf(first)} with ${cushionWord(first.cushioning).toLowerCase()} cushioning (${first.cushioning}/10 on our scale) and ${mm(first.dropMM)} heel drop.${wide && first.widthOptions ? ' It also comes in wide sizes.' : ''} A sensible place to start for ${useSentence(answers)}.`
    : '';

  const why: string[] = [];
  if (first) {
    why.push(`You told us you want shoes for ${useSentence(answers)}, so we looked at shoes made for that first.`);
    if (answers.feel && answers.feel !== 'unsure') why.push(`You like a ${answers.feel === 'balanced' ? 'middle-of-the-road' : answers.feel} feel, and this pair is ${first.cushioning}/10 on our cushioning scale.`);
    else why.push(`You were not sure how soft you like them, so that did not decide anything.${list.picks.some((p) => p.role === 'softer' || p.role === 'firmer') ? ' The other picks let you compare.' : ''}`);
    if (wide) why.push(first.widthOptions ? 'You need room for your toes, and this model is listed in wide sizes.' : 'You need room for your toes, but we list no wide size for this model. Check it before you buy.');
    if (list.keep) why.push(list.keep.successor ? `You like your ${list.keep.current.brand} ${list.keep.current.model}, and this is the version that replaced it. New versions can feel different, so try it on first.` : 'You already like this shoe. That is the strongest hint we have.');
    const tie = tieSentence(list);
    if (tie) why.push(tie);
  }

  const rotation: ShoeRecommendation['rotation'] = [
    { purpose: answers.paceGoal === 'walk' ? 'Walking' : 'Most days', shoeType: first ? kindOf(first) : 'everyday trainer', description: 'The pair you reach for most.' },
  ];
  if (answers.paceGoal !== 'walk' && !hasReportedInjury(answers) && (answers.weeklyMileage > 30 || answers.paceGoal === 'tempo' || answers.paceGoal === 'race'))
    rotation.push({ purpose: 'Fast days', shoeType: answers.terrain === 'trail' ? 'lighter trail shoe' : 'light, quick shoe', description: 'For intervals, tempo runs and races.' });
  if (answers.paceGoal !== 'walk' && (answers.weeklyMileage > 40 || ['half-marathon', 'marathon', 'ultra'].includes(answers.distance)))
    rotation.push({ purpose: 'Long run', shoeType: 'softer trainer', description: 'More foam for your longest, easiest run.' });

  return {
    shoeProfile: {
      category: first ? kindOf(first).replace(/^./, (c) => c.toUpperCase()) + (wide && first.widthOptions ? ', wide sizes' : '') : '',
      cushioning: first ? `${cushionWord(first.cushioning)} (${first.cushioning}/10)` : '',
      dropRange,
      supportType,
      summary,
    },
    categoryExplanation: `${first ? `The first pick has ${mm(first.dropMM)} heel drop. ` : ''}${DROP_STATEMENT}`,
    rotation,
    trainingEmphasis: trainingTips(answers),
    whyItWorks: why.join(' '),
    slug: '',
  };
}
