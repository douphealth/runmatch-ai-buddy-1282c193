import type { QuizAnswers } from './quiz-data';
import { needsWideShoe } from './safety';

export interface FitPriority {
  label: string;
  detail: string;
}

/**
 * What to check when trying shoes on, derived from the runner's answers.
 * Shared by the result page and the prerenderer so both say the same thing.
 */
export function getFitPriorities(answers: QuizAnswers): FitPriority[] {
  const wide = needsWideShoe(answers);
  return [
    {
      label: 'Toe room',
      detail: wide
        ? 'About a thumb-width in front of the longest toe, and nothing pressing on the sides of your toes'
        : 'About a thumb-width in front of the longest toe',
    },
    {
      label: 'Heel hold',
      detail: answers.injuries.includes('achilles')
        ? 'Secure, with nothing rubbing the back of your heel'
        : 'No slipping when you walk up a step or push off',
    },
    {
      label: 'Midfoot hold',
      detail: 'Snug like a handshake. Loosen the laces before you decide the shoe is too tight',
    },
    {
      label: 'Width',
      detail: wide
        ? 'Ask for a wide size: usually 2E for men and D for women. The upper should not bulge over the sole'
        : 'If the ball of your foot feels squeezed, try the wide size before you go up in length',
    },
    {
      label: 'Your insoles',
      detail: 'If you wear insoles or orthotics, take them with you and try the shoe with them in',
    },
  ];
}
