import type { QuizAnswers } from './quiz-data';

/**
 * Safe handling of health answers.
 *
 * Two levels:
 *  - stop: warning signs, or feet that cannot feel a badly fitting shoe. The tool offers no shoes at all and says
 *    who to see. A shoe is the wrong next step, and a shop button next to that advice would undermine it.
 *  - caution: a known, mild or past problem. The tool shows a comfort-first shortlist without race or speed shoes,
 *    under a notice that shoes cannot diagnose or treat anything.
 *
 * Sources for the warning signs: NHS "Heel pain" (nhs.uk/conditions/foot-pain/heel-pain) and, for loss of feeling with
 * diabetes, the IWGDF 2023 guideline on preventing foot ulcers (doi:10.1002/dmrr.3651).
 */

export const INJURY_LABELS: Record<string, string> = {
  'plantar-fasciitis': 'heel or arch pain',
  'shin-splints': 'shin splints',
  'it-band': 'IT band pain',
  'knee-pain': 'knee pain',
  achilles: 'Achilles pain',
  bunion: 'a bunion or sore toe joint',
  returning: 'coming back after an injury',
  'red-flag': 'strong, new or worsening pain',
  'numb-feet': 'numbness or loss of feeling',
};

type Health = Pick<QuizAnswers, 'injuries'>;

/** Pain, a condition or a recent injury: anything that calls for cautious shoes. */
export const hasReportedInjury = (answers: Health): boolean => answers.injuries.some((i) => i !== 'none');

/** Wide feet, or a bunion that needs room at the widest part of the shoe. */
export const needsWideShoe = (answers: Pick<QuizAnswers, 'injuries' | 'footType'>): boolean =>
  answers.footType === 'wide' || answers.injuries.includes('bunion');

export interface Triage {
  stop: boolean;
  reason?: 'red-flag' | 'numb-feet';
}

export function getTriage(answers: Health): Triage {
  if (answers.injuries.includes('red-flag')) return { stop: true, reason: 'red-flag' };
  if (answers.injuries.includes('numb-feet')) return { stop: true, reason: 'numb-feet' };
  return { stop: false };
}

export interface StopAdvice {
  title: string;
  summary: string;
  steps: string[];
  urgent: string;
  source: { label: string; url: string };
}

const URGENT =
  'Get urgent medical help if you cannot walk or put weight on it, if the foot or ankle has changed shape, if you heard a snap or pop when it happened, or if it is hot, red and swollen and you feel unwell.';

/** What to do instead of buying shoes. */
export function getStopAdvice(answers: Health): StopAdvice | null {
  const { reason } = getTriage(answers);
  if (reason === 'red-flag')
    return {
      title: 'See a clinician before you choose shoes',
      summary:
        'What you describe should be looked at by a person, not a quiz. A new shoe cannot tell you what is wrong, and it could delay the help you need. So we are not showing you any shoes today.',
      steps: [
        'Book a visit with your doctor, a physiotherapist or a podiatrist, and say how long it has hurt and what makes it worse.',
        'Stop the activity that causes the pain until you have been seen.',
        'Ask whether you can run or walk for exercise, and whether anything about your shoes should change. Then come back here with the answer.',
      ],
      urgent: URGENT,
      source: { label: 'NHS advice on heel pain and when to get help', url: 'https://www.nhs.uk/conditions/foot-pain/heel-pain/' },
    };
  if (reason === 'numb-feet')
    return {
      title: 'Have your feet checked before you choose shoes',
      summary:
        'If you cannot feel your feet well, you may not notice a shoe that rubs or presses, and "it feels comfortable" stops being a safe test. This quiz relies on that test, so we are not showing you any shoes.',
      steps: [
        'Ask your doctor or a podiatrist for a foot check, soon if the numbness is new or spreading.',
        'If you have diabetes, tell your diabetes team before you buy shoes or start running. People at higher risk are advised to wear properly fitting shoes chosen with professional help.',
        'Until then, look at your feet every day, the soles too, for blisters, cuts or red patches. Have any wound seen promptly.',
      ],
      urgent: 'Get urgent medical help for a wound, blister or red, hot or swollen area on a foot you cannot feel well, or for sudden numbness or weakness.',
      source: { label: 'IWGDF 2023 guideline on preventing foot ulcers in people with diabetes', url: 'https://pubmed.ncbi.nlm.nih.gov/37302121/' },
    };
  return null;
}

export interface SafetyNotice {
  title: string;
  summary: string;
  bullets: string[];
  /** Human-readable names of what the runner reported. */
  reported: string[];
  /** Headline label for the top result when a notice is active. */
  topPickLabel: string;
}

/** Red-flag symptoms that warrant prompt medical attention (standard, conservative guidance). */
export const RED_FLAGS =
  'See a clinician soon for severe swelling, pain that stops you putting weight on the foot, numbness or tingling, or pain at night or at rest.';

export function getSafetyNotice(answers: Health): SafetyNotice | null {
  if (!hasReportedInjury(answers) || getTriage(answers).stop) return null;
  const list = answers.injuries.filter((i) => i !== 'none');
  const reported = list.map((i) => INJURY_LABELS[i] ?? i.replace(/-/g, ' '));
  const onlyReturning = list.every((i) => i === 'returning');
  const bullets = [
    onlyReturning
      ? 'If you have not been cleared to run yet, ask the person who treated you first. Start with less than you think you can do, and stop if the pain returns.'
      : 'If it hurts now, is getting worse, keeps coming back or has lasted more than two weeks, see a physiotherapist, sports-medicine doctor or podiatrist before you choose shoes or add distance.',
    'We left out race and speed shoes. No shoe on this list is proven to treat or prevent an injury.',
  ];
  if (list.includes('bunion')) bullets.push('Every shoe here is listed in wide sizes. Nothing should touch or press on the sore joint when you try it on.');
  if (list.includes('achilles')) bullets.push('Avoid a sudden change in heel height. Stay close to the drop of the shoes you wear now, and ask your physiotherapist before you change it.');
  if (list.includes('plantar-fasciitis')) bullets.push('If you have diabetes as well as heel pain, or tingling in the foot, see a doctor first.');
  bullets.push(RED_FLAGS);
  return {
    title: onlyReturning ? 'Coming back after an injury? Go gently' : 'You mentioned pain. Read this first',
    summary:
      'Shoes can change how running feels, but they cannot diagnose or treat an injury. Take this list as a cautious, comfort-first starting point.',
    bullets,
    reported,
    topPickLabel: 'Comfort-first pick',
  };
}
