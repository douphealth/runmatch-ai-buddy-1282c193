/**
 * Copy for the landing page that must stay identical in three places:
 * the visible FAQ (SEOContent), the prerendered HTML and the FAQPage JSON-LD.
 * Keep it here, import it everywhere.
 */
import { BODY_WEIGHT_STATEMENT, PRONATION_STATEMENT, REPLACEMENT_STATEMENT, ROTATION_STATEMENT } from './evidence';

export const LANDING_TITLE = 'Free Running Shoe Finder Quiz: Match Shoes to Your Feet | GearUpToFit';

export const LANDING_DESCRIPTION =
  'Free running shoe finder quiz. One clear answer for your terrain, the feel you like, your width and budget, with the reasons and what would change it. 10 questions · about a minute.';

export const LANDING_H1 =
  'Running Shoe Finder Quiz: Find the Right Running Shoes for Your Feet, Mileage, Terrain and Budget';

export const LANDING_FAQS: { question: string; answer: string }[] = [
  {
    question: 'Is the Shoe Finder free?',
    answer:
      'Yes. The quiz, your ranked shortlist, the reasons for each pick and a rotation plan are free with no signup. Some shoe links are Amazon affiliate links: GearUpToFit may earn a commission at no extra cost to you. Rankings come from the scoring engine, never from commission.',
  },
  {
    question: 'How long does the running shoe quiz take?',
    answer:
      'About a minute. There are ten short questions (terrain, use, weekly distance, race distance, feel, width, side support, health, brands and budget) plus one optional step where you can name a shoe you already know. Walkers get one question less.',
  },
  {
    question: 'How does the Shoe Finder choose a shoe?',
    answer:
      'Fixed, published rules compare every shoe in our list with your answers. Terrain, what you use the shoes for, how they should feel and whether they are wide enough count most. Arch type hardly counts, because trials found little benefit from it. When many shoes fit equally well, we say it is a tie and show you how they differ. The full weights are on the methodology page.',
  },
  {
    question: 'Is the Shoe Finder a medical tool?',
    answer:
      'No. It is an educational running shoe finder. It does not diagnose injuries or prescribe treatment. If you have pain, an injury or a medical foot condition, see a qualified clinician first. If you report warning signs or numb feet, we show no shoes at all and tell you who to see. Health answers stay in your browser tab: they are never put in a link or sent to us.',
  },
  {
    question: 'Should beginners use neutral or stability shoes?',
    answer: `A comfortable neutral daily trainer is a good start, and some people prefer extra support. ${PRONATION_STATEMENT}`,
  },
  {
    question: 'I am a heavier runner. Do I need the thickest shoe?',
    answer: BODY_WEIGHT_STATEMENT,
  },
  {
    question: 'What is a shoe rotation and does it help?',
    answer: `A rotation means alternating between two or three pairs, for example a daily trainer, a faster shoe and a cushioned long-run shoe. ${ROTATION_STATEMENT}`,
  },
  {
    question: 'How should running shoes fit?',
    answer:
      'Most runners need a secure heel, a comfortable midfoot hold and roughly a thumb-width of space in front of the longest toe. Shoes should feel stable and comfortable while walking or jogging.',
  },
  {
    question: 'How often should I replace running shoes?',
    answer: REPLACEMENT_STATEMENT,
  },
];

export const RELATED_GUIDES: { href: string; label: string }[] = [
  { href: 'https://gearuptofit.com/review/best-running-shoes/', label: 'Best running shoes' },
  { href: 'https://gearuptofit.com/review/best-daily-running-shoes/', label: 'Best daily running shoes' },
  { href: 'https://gearuptofit.com/review/best-running-shoes-for-beginners/', label: 'Best beginner running shoes' },
  { href: 'https://gearuptofit.com/running/how-to-choose-the-right-running-shoes/', label: 'How to choose running shoes' },
  { href: 'https://gearuptofit.com/running/best-outdoor-running-shoes/', label: 'Best outdoor & trail running shoes' },
];
