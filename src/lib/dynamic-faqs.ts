import { QuizAnswers } from './quiz-data';
import { BODY_WEIGHT_STATEMENT, DROP_STATEMENT, PRONATION_STATEMENT, REPLACEMENT_STATEMENT, ROTATION_STATEMENT } from './evidence';
import { TIE_MARGIN } from './scoring-engine';

/** "500–800 km at about 45 km a week works out to roughly 2–4 months." or '' when not meaningful. */
function replacementTimeline(weeklyKm: number): string {
  if (!Number.isFinite(weeklyKm) || weeklyKm < 5) return '';
  const weeksPerMonth = 4.345;
  const lo = Math.max(1, Math.round(500 / (weeklyKm * weeksPerMonth)));
  const hi = Math.max(lo, Math.round(800 / (weeklyKm * weeksPerMonth)));
  const span = lo === hi ? `about ${lo} month${lo === 1 ? '' : 's'}` : `roughly ${lo}–${hi} months`;
  return ` At about ${Math.round(weeklyKm)} km a week, that works out to ${span} of use.`;
}

export function getDynamicFAQs(answers: QuizAnswers) {
  const hasInjury = answers.injuries.some((i) => i !== 'none');
  const faqs = [
    {
      question: 'How does the Shoe Finder choose my first pick?',
      answer: `Every shoe in our list is scored against your answers with fixed, published rules. Terrain, use, feel and width count most. Shoes within ${Math.round(TIE_MARGIN * 100)} points of each other are a tie. From a tie we start with the most middle-of-the-road pair, then show others that are softer, firmer, lighter, flatter or cheaper. Commission is not part of the rules. The same answers always give the same result.`,
    },
    {
      question: 'What is a shoe rotation and why might I want one?',
      answer: `A shoe rotation means alternating between two or three pairs of running shoes through the week, for example a daily trainer, a faster shoe for workouts and a cushioned shoe for long runs. ${ROTATION_STATEMENT}`,
    },
    {
      question: 'How often should I replace my running shoes?',
      answer: `${REPLACEMENT_STATEMENT}${replacementTimeline(answers.weeklyMileage)}`,
    },
  ];

  faqs.push(
    {
      question: 'Do I need to know my arch type or pronation?',
      answer: `No. ${PRONATION_STATEMENT} If you answer "not sure", we start with neutral shoes, the most common kind.`,
    },
    { question: 'Does heel drop matter?', answer: DROP_STATEMENT },
    { question: 'I am a heavier runner. Do I need the thickest shoe?', answer: BODY_WEIGHT_STATEMENT },
  );

  if (hasInjury) {
    faqs.push({
      question: 'How do my health answers affect the result?',
      answer:
        "Because you mentioned pain or an injury, we left out race and speed shoes. Shoes cannot diagnose or treat an injury, so this is a comfort-first shortlist, not medical advice. If the pain is current, getting worse or has lasted more than a couple of weeks, see a physiotherapist, sports-medicine doctor or podiatrist before choosing shoes.",
    });
  }

  faqs.push(
    {
      question: 'Can I share my result?',
      answer: 'Yes. Use the Copy Link button on your result to send it to running partners, coaches or friends. The link holds your answers about terrain, use, feel, fit, budget and brands. It never holds health answers, so a person who opens it may see a different list from yours if you gave any.',
    },
    {
      question: 'Are the Amazon links affiliate links?',
      answer: 'Yes. As an Amazon Associate, GearUpToFit earns from qualifying purchases, at no extra cost to you. That helps keep the Shoe Finder free. Commission is not part of the ranking.',
    },
  );

  return faqs;
}
