import { shoeDatabase, Shoe } from './shoe-database';
import { BODY_WEIGHT_STATEMENT, DROP_STATEMENT, PRONATION_STATEMENT, ROTATION_STATEMENT, SUPER_SHOE_STATEMENT } from './evidence';

export interface CategoryDef {
  slug: string;
  h1: string;
  title: string; // <60 chars
  description: string; // <160 chars
  intro: string;
  filter: (s: Shoe) => boolean;
  sort?: (a: Shoe, b: Shoe) => number;
  faqs: { question: string; answer: string }[];
  howTo: { name: string; description: string; steps: { name: string; text: string }[] };
  quizPrefill?: string; // search string appended to /
}

const byScore = (scoreFn: (s: Shoe) => number) => (a: Shoe, b: Shoe) => scoreFn(b) - scoreFn(a);

export const CATEGORIES: CategoryDef[] = [
  {
    slug: 'daily-trainer',
    h1: 'Best Daily Trainer Running Shoes (2026)',
    title: 'Best Daily Trainer Running Shoes 2026 | Shoe Finder',
    description: 'Top daily trainer running shoes for 2026 — structured specs, editor-reviewed picks, and a free quiz to find your match. 10 questions · about a minute.',
    intro: 'Daily trainers are the workhorse of any rotation: durable midsoles, balanced cushioning, and comfort across 30–80% of your weekly mileage. These are our 2026 top picks, scored against the same specs we use inside the Shoe Finder.',
    filter: s => s.category === 'daily' || s.category === 'hybrid',
    sort: byScore(s => s.cushioning * 1.2 + (s.widthOptions ? 1 : 0) - Math.abs(s.weightGrams - 280) / 50),
    faqs: [
      { question: 'What is a daily trainer running shoe?', answer: 'A daily trainer is a durable, well-cushioned road shoe built for the majority of your weekly mileage — easy runs, recovery, and moderate efforts. Look for cushioning 6–8/10 and weights 240–300g.' },
      { question: 'How long do daily trainers last?', answer: 'Many daily trainers are replaced after roughly 300–500 miles (500–800 km), depending on your weight, surface and the foam. Alternating two pairs can help each one last longer.' },
      { question: 'Do I need more than one daily trainer?', answer: `A 2-shoe rotation (daily plus a speed or long-run shoe) is a common approach. ${ROTATION_STATEMENT}` },
    ],
    howTo: {
      name: 'How to Choose a Daily Trainer Running Shoe',
      description: 'Pick a daily trainer that suits your surface, your runs and the feel you like.',
      steps: [
        { name: 'Start with comfort', text: 'Try three pairs and jog in each. Keep the one you stop noticing. Foot type matters less than most guides say.' },
        { name: 'Pick the feel you like', text: 'Soft, firm or in between is a matter of taste. No study sets a cushioning level for a weekly distance.' },
        { name: 'Verify the drop and weight', text: DROP_STATEMENT },
        { name: 'Take the Shoe Finder quiz', text: 'Get a personalized 3-shoe rotation. 10 questions · about a minute, free.' },
      ],
    },
  },
  {
    slug: 'marathon',
    h1: 'Best Marathon Running Shoes (2026)',
    title: 'Best Marathon Running Shoes 2026 | Shoe Finder',
    description: 'Carbon-plated, max-cushion race-day shoes for marathon and half-marathon PRs. Free quiz to pick the right one for your stride.',
    intro: 'Marathon race-day shoes pair high-energy foam (PEBA, ZoomX, FuelCell) with a carbon plate for sustained propulsion across 13.1–26.2 miles. These are the top performers in our 2026 database.',
    filter: s => s.category === 'race' || (s.category === 'max-cushion' && s.bestDistances.includes('marathon')),
    sort: byScore(s => -s.weightGrams + s.cushioning * 8),
    faqs: [
      { question: 'Are carbon-plated shoes worth it for marathon?', answer: `They can be for racing. ${SUPER_SHOE_STATEMENT}` },
      { question: 'How many miles can I run in a super shoe?', answer: 'They usually wear out sooner than daily trainers, but we have no controlled figures. Save them for races and key workouts, and check the foam and grip.' },
      { question: 'Do I need a super shoe to run a marathon?', answer: 'No. A well-cushioned daily trainer is fine for first marathons. Race shoes are for people chasing a time who have already tested them in training.' },
    ],
    howTo: {
      name: 'How to Pick a Marathon Race-Day Shoe',
      description: 'Find a race-day shoe that fits your pace, distance, and biomechanics.',
      steps: [
        { name: 'Decide if you want a race shoe', text: 'It is optional. If you have a comfortable pair for long runs, you can race in it.' },
        { name: 'Test long-run compatibility', text: 'Do at least one 18–22 mile long run in the shoe before race day to confirm tolerance.' },
        { name: 'Try more than one', text: 'People respond differently to plated shoes. Compare two pairs at race pace before you decide.' },
        { name: 'Take the Shoe Finder quiz', text: 'Get a race-day pick alongside your daily and speed shoes in one rotation.' },
      ],
    },
  },
  {
    slug: 'trail',
    h1: 'Best Trail Running Shoes (2026)',
    title: 'Best Trail Running Shoes 2026 | Shoe Finder',
    description: 'Top trail running shoes for technical, mixed, and groomed terrain. Aggressive lugs, rock plates, and source-linked specs where available — free quiz inside.',
    intro: 'Trail shoes need traction, protection, and terrain-specific midsole tuning. These picks cover technical mountain singletrack to groomed fire roads.',
    filter: s => s.terrain.includes('trail') || s.category === 'trail',
    sort: byScore(s => s.cushioning + (s.widthOptions ? 0.5 : 0) + (s.year - 2024) * 0.25),
    faqs: [
      { question: 'Can I use road shoes on trail?', answer: 'For groomed gravel and fire roads, yes. For technical singletrack with roots, rocks, and mud, dedicated trail shoes with 3mm+ lugs and a rock plate are safer.' },
      { question: 'What lug depth do I need?', answer: '2–3mm for dry/hardpack, 4–5mm for soft/muddy terrain, 6mm+ for snow and extreme mud.' },
      { question: 'Are waterproof trail shoes worth it?', answer: 'Only in cold or persistent wet conditions. GORE-TEX shoes run warmer and dry slower once water enters from the top.' },
    ],
    howTo: {
      name: 'How to Choose a Trail Running Shoe',
      description: 'Match your trail shoe to terrain, distance, and protection needs.',
      steps: [
        { name: 'Define your primary terrain', text: 'Technical (rocks/roots), mixed (groomed singletrack), or door-to-trail (mostly road).' },
        { name: 'Pick lug depth', text: '2–3mm for hardpack, 4–5mm for mud, 6mm+ for snow.' },
        { name: 'Decide on a rock plate', text: 'Essential for technical terrain or any ultra distance.' },
        { name: 'Take the Shoe Finder quiz', text: 'Get trail shoes that suit your distance, the feel you like and the width you need.' },
      ],
    },
  },
  {
    slug: 'stability',
    h1: 'Best Stability Running Shoes for Overpronation (2026)',
    title: 'Best Stability Running Shoes 2026 | Shoe Finder',
    description: 'Top stability shoes for overpronation and flat feet. Guide rails, medial posts, structured specs, and a free quiz inside.',
    intro: 'Modern stability shoes use guide rails and broad bases rather than aggressive medial posts to keep the foot aligned without forcing it. These picks balance support with a natural ride.',
    filter: s => s.category === 'stability' || s.pronation.includes('overpronation'),
    sort: byScore(s => (s.pronation.includes('overpronation') ? 5 : 0) + s.cushioning),
    faqs: [
      { question: 'Do I need a stability shoe?', answer: `Usually only if you like how it feels. ${PRONATION_STATEMENT}` },
      { question: 'What is overpronation?', answer: 'It means the foot rolls inward more than average after landing. Some inward roll is normal. In a one-year study of 927 new runners, pronated feet were not linked to more injuries.' },
      { question: 'Are guide rails better than medial posts?', answer: 'They are two ways to make a shoe steadier: raised sides, or firmer foam on the inner side. We know of no trial that shows one is better, so try both.' },
    ],
    howTo: {
      name: 'How to Choose a Stability Running Shoe',
      description: 'Decide if you like side support, then choose by comfort and width.',
      steps: [
        { name: 'Compare with a neutral shoe', text: 'Jog in one support shoe and one neutral shoe. If you cannot feel a difference, you do not need the support.' },
        { name: 'Ask about pain', text: 'If your ankle, arch or shin hurts, see a clinician first. A support shoe is not a treatment.' },
        { name: 'Confirm width fit', text: 'A shoe that pinches is the wrong shoe, whatever its support. Look for 2E or 4E if you need room.' },
        { name: 'Take the Shoe Finder quiz', text: 'See how support shoes compare with the rest for your answers. 10 questions · about a minute.' },
      ],
    },
  },
  {
    slug: 'max-cushion',
    h1: 'Best Max-Cushion Running Shoes (2026)',
    title: 'Best Max-Cushion Running Shoes 2026 | Shoe Finder',
    description: 'Max-cushion daily trainers for long runs and easy days. Structured specs and a free quiz inside.',
    intro: 'Max-cushion shoes have the thickest, softest midsoles. Many runners like them for long, easy days. They are a comfort choice: they do not treat knee or shin pain.',
    filter: s => s.category === 'max-cushion' || s.cushioning >= 9,
    sort: byScore(s => s.cushioning * 2 - Math.abs(s.weightGrams - 280) / 100),
    faqs: [
      { question: 'Are max-cushion shoes slower?', answer: 'They are usually heavier, which can make fast running harder. On easy days that hardly matters.' },
      { question: 'Do max-cushion shoes prevent injury?', answer: `Nobody has shown that the thickest shoes do. ${BODY_WEIGHT_STATEMENT}` },
      { question: 'Are max-cushion shoes good for beginners?', answer: 'They can be, if you like a soft feel and the shoe is steady under you. A regular daily trainer is just as good a start.' },
    ],
    howTo: {
      name: 'How to Choose a Max-Cushion Running Shoe',
      description: 'Pick a soft shoe that still feels steady.',
      steps: [
        { name: 'Check that you like soft', text: 'Try it next to a regular trainer. Body weight or weekly distance does not decide this for you.' },
        { name: 'Check stack height vs. stability', text: 'Stacks above 40mm can feel tippy — stand on one leg in the shop and choose another pair if you wobble.' },
        { name: 'Avoid for speed work', text: 'Max-cushion shoes are recovery/long-run tools, not workout shoes.' },
        { name: 'Take the Shoe Finder quiz', text: 'Get a rotation that pairs your max-cushion daily with a faster shoe for variety.' },
      ],
    },
  },
  {
    slug: 'budget',
    h1: 'Best Budget Running Shoes Under $120 (2026)',
    title: 'Best Budget Running Shoes Under $120 | Shoe Finder',
    description: 'Running shoes that launched under $120, with specs side by side and a free quiz to find the pair that suits you.',
    intro: 'You do not need a $250 super shoe to start running. These sub-$120 picks deliver durable foams, reliable outsoles, and good value.',
    filter: s => s.priceUSD <= 120,
    // Value, not "cheapest": the page's own advice is that $90-$130 is the sweet spot and that very cheap pairs are often
    // last-gen. So: well cushioned, a recent model, wide sizes, and a price close to $100 all count.
    sort: byScore(s => s.cushioning * 2 + (s.year - 2024) * 1.5 + (s.widthOptions ? 1 : 0) - Math.abs(s.priceUSD - 100) / 15),
    faqs: [
      { question: 'Are cheap running shoes bad?', answer: 'No. Many sub-$120 shoes use the same outsole rubber and similar EVA foams as premium models. They simply skip the carbon plate and PEBA midsole.' },
      { question: 'How much should a beginner spend?', answer: 'Many good everyday trainers launch at $90–$130. Cheaper pairs can be fine too: a higher price does not mean a better fit.' },
      { question: 'Where can I find deals?', answer: 'End-of-cycle models (e.g., Pegasus 40 vs 41) often sell at 30–50% off when the new version launches. Specs are nearly identical.' },
    ],
    howTo: {
      name: 'How to Find the Best Budget Running Shoe',
      description: 'Get premium ride quality without paying premium prices.',
      steps: [
        { name: 'Target previous-generation models', text: 'Pegasus 40, Ghost 15, Cumulus 25 — last year\'s flagships at 30–50% off.' },
        { name: 'Skip carbon plates if budget is tight', text: 'Most people do not need one for training.' },
        { name: 'Buy from authorized retailers', text: 'Check who the seller is and read the return terms before you buy, so you can send back a pair that does not fit.' },
        { name: 'Take the Shoe Finder quiz', text: 'Filter by your budget and get only shoes you can actually afford.' },
      ],
    },
  },
];

export function getCategory(slug: string): CategoryDef | undefined {
  return CATEGORIES.find(c => c.slug === slug);
}

export function getCategoryShoes(cat: CategoryDef, limit = 8): Shoe[] {
  const filtered = shoeDatabase.filter(cat.filter);
  const sorted = cat.sort ? [...filtered].sort(cat.sort) : filtered;
  return sorted.slice(0, limit);
}
