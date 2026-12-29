import { BLOCKED_SOURCES, catalogRecord, releases } from './catalog';
/**
 * Content model for the methodology page. Rendered by the React page and by the
 * build-time prerenderer from this one structure, and computed from the real
 * engine constants and database, so the published explanation cannot drift from
 * how shoes are actually scored.
 */
import {
  FACTOR_LABELS,
  INJURY_RACE_PENALTY,
  INJURY_SPEED_PENALTY,
  SCORING_FAMILIARITY_WEIGHT,
  SCORING_WEIGHTS,
  TIE_MARGIN,
} from './scoring-engine';
import { shoeDatabase } from './shoe-database';
import { EVIDENCE } from './evidence';
import { EDITORIAL } from './editorial';
import { SHOE_DATABASE_LAST_UPDATED_LABEL } from './price-tier';
import { getNewerVersion } from './shoe-insights';

export type Block =
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'table'; head: string[]; rows: string[][] }
  | { type: 'links'; items: { label: string; href: string; note?: string }[] };

export interface Section {
  id: string;
  heading: string;
  blocks: Block[];
}

export const METHODOLOGY_TITLE = 'How the Shoe Finder Scores Running Shoes: Methodology, Weights and Sources';
export const METHODOLOGY_DESCRIPTION =
  'How the Shoe Finder ranks running shoes: the nine factors and their weights, how ties, pain and older models are handled, where the data comes from, and the research behind it.';
export const METHODOLOGY_LAST_REVIEWED = '2026-12-29';

const FACTOR_DESCRIPTIONS: Record<keyof typeof SCORING_WEIGHTS, string> = {
  terrain: 'Is the shoe made for the surface you use most (road, trail or track)? Track requires a track listing. Mixed requires both road and trail. We exclude incompatible surfaces before scoring.',
  pace: 'Does the kind of shoe suit the use: walking, easy running, everyday training, fast sessions or racing?',
  feel: 'Does the cushioning match the feel you like (soft, in between, firm)? If you are not sure, we start in the middle.',
  footType: 'If shoes pinch you, or you have a bunion: is the model listed in wide sizes? Arch height is not scored.',
  distance: 'Is the shoe listed for the distance you train for?',
  budget: 'Is the launch price inside the range you chose? Today’s shop price may be lower.',
  mileage: 'Race and speed shoes lose a little for big weekly distances. Beginner-friendly models gain a little for small ones.',
  pronation: 'Does the shoe have side support, if you like it? Kept small on purpose: see the research below.',
  brand: 'Separates shoes that are otherwise equal. No preference means no penalty.',
};

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function getMethodologySections(): Section[] {
  const total = shoeDatabase.length;
  const brands = new Set(shoeDatabase.map((s) => s.brand.toLowerCase())).size;
  const withSource = shoeDatabase.filter(s=>releases.some(r=>r.id===s.id) || Object.values(catalogRecord(s).fields).some(f=>f.url)).length;
  const previousGen = shoeDatabase.filter((s) => getNewerVersion(s)).length;
  const familiarityShare = SCORING_FAMILIARITY_WEIGHT / (1 + SCORING_FAMILIARITY_WEIGHT);

  return [
    {
      id: 'what-it-does',
      heading: 'What the Shoe Finder does',
      blocks: [
        { type: 'p', text: 'We check the surface, intended use, required width and launch budget first. We score compatible shoes with published rules. You may get one to three options or no reliable match. We have not lab-tested these shoes.' },
      ],
    },
    {
      id: 'scoring',
      heading: 'What counts, and how much',
      blocks: [
        { type: 'p', text: 'Terrain, use, feel and width carry most of the score, because a shoe that is comfortable, fits and suits the job is the best-supported advice there is. Arch type and gait carry little, because trials found little or no benefit from choosing shoes that way.' },
        {
          type: 'table',
          head: ['Factor', 'Weight', 'What it checks'],
          rows: (Object.keys(SCORING_WEIGHTS) as (keyof typeof SCORING_WEIGHTS)[])
            .sort((a, b) => SCORING_WEIGHTS[b] - SCORING_WEIGHTS[a])
            .map((k) => [FACTOR_LABELS[k], pct(SCORING_WEIGHTS[k]), FACTOR_DESCRIPTIONS[k]]),
        },
        { type: 'p', text: `Optional tenth factor: if you name a shoe you already know, "Feel of your current shoe" is added with about ${pct(familiarityShare)} of the total weight (the other nine are scaled down). It rewards similar cushioning, drop and weight, and uses what you dislike about the pair to avoid the same problem. If you like the pair, we tell you to keep it, when it meets your needs.` },
        { type: 'p', text: 'The weights are our judgment, guided by the research below. No study has tested this exact formula.' },
      ],
    },
    {
      id: 'adjustments',
      heading: 'Ties, and how the first shoe is chosen',
      blocks: [
        {
          type: 'ul',
          items: [
            `Ties: shoes within ${Math.round(TIE_MARGIN * 100)} points of the best score are treated as equal, and we tell you how many there are. We do not show percentages, because they suggest a precision nobody has.`,
            'First pick from a tie: a favorite brand if you named one, then the shoe whose cushioning, drop and weight are closest to the middle of the group, then the stable catalog ID. It is the easiest pair to judge the others against.',
            'For four or more close matches we may ask one optional question. We choose the most even split by listed weight, drop or US launch price. Your choice narrows the tied group without changing the scores. Skipping keeps the tie.',
            'We show up to three options, including a lower MSRP and a different feel or construction when justified. All must meet your surface, use, width and selected US launch ranges. With no suitable pair we say so.',
            `We flag ${previousGen} possible earlier generations. A higher family number does not establish availability in your market. Age and merchant listings do not change the quiz score.`,
            'No paid placement: commission, sponsorship and affiliate status are not inputs.',
          ],
        },
      ],
    },
    {
      id: 'injuries',
      heading: 'Pain, injuries and health answers',
      blocks: [
        {
          type: 'ul',
          items: [
            'Warning signs (strong, new or worsening pain, swelling, pain at night, pain for more than two weeks, or you cannot put weight on it): we show no shoes and tell you to see a clinician.',
            'Numbness or loss of feeling, with or without diabetes: we show no shoes, because "it feels comfortable" is not a safe test for feet that cannot feel.',
            `Milder or past problems: a notice first, then a comfort-first list. Race shoes lose ${Math.round(INJURY_RACE_PENALTY * 100)} points, speed shoes lose ${Math.round(INJURY_SPEED_PENALTY * 100)}, and neither is used as a pick.`,
            'We do not score shoes per injury. We found no good evidence that a given shoe suits a given injury.',
            'Health answers stay in your browser tab. They are never put in a link, a page title, an email, our statistics or your saved results.',
          ],
        },
        { type: 'p', text: 'This is educational information, never medical advice.' },
      ],
    },
    {
      id: 'data',
      heading: 'Where the shoe data comes from',
      blocks: [
        { type: 'p', text: `The database holds ${total} shoes from ${brands} brands. Each record lists weight, heel-to-toe drop, terrain, intended distances, widths, launch price (MSRP) and a cushioning rating from 1 to 10. The cushioning rating is our own editorial scale, not a lab measurement. Prices are launch prices (MSRP). We never show live shop prices or stock.` },
        { type: 'p', text: `Last full catalog review in ${SHOE_DATABASE_LAST_UPDATED_LABEL}. We have direct evidence for some fields on ${withSource} of ${total} active shoes. Cards name the source, market and review date where known. Other values are provisional catalog entries. We flag evidence older than 180 days. A maker listing does not establish stock or a local release elsewhere.` },
        { type: 'p', text: 'Our December 23 simulation used the catalog and rules available that day. It measures ties in synthetic answers. It cannot measure purchases, injury prevention or individual fit.' },
        { type: 'links', items: [{label:'Read the original 288,000-case simulation',href:'https://gearuptofit.com/shoe-finder/stories/59-running-shoes/'}] },
      ],
    },
    {
      id:'release-notes',
      heading:'Regional listings, verified sources and blocked storefronts',
      blocks:[
        {type:'p',text:`We track model families and regional manufacturer evidence separately from shopping links. Direct product-page or corporate press-release evidence now covers ${withSource} of ${total} active models across accessible manufacturer sites. ${BLOCKED_SOURCES.length} brand storefronts (${BLOCKED_SOURCES.map(b=>b.brand).join(', ')}) returned HTTP 403 or an anti-bot challenge; we do not bypass access controls and keep unverified entries queued for manual review. Conflicting manufacturer units (such as the Austrian GEL-NIMBUS 29 and US Wave Inspire 21) have disputed values withheld.`},
        {type:'links',items:releases.slice(0,12).map(row=>{
          const f=Object.values(row.fields).find(v=>v.url)!;
          return {label:[row.brand,row.family,row.version,row.market??'announcement',row.sku].filter(Boolean).join(' '),href:f.url!,note:'Manufacturer · checked '+f.checked};
        })},
      ],
    },
    {
      id: 'research',
      heading: 'What the research says',
      blocks: [
        { type: 'p', text: 'Where a note on this site rests on research, it comes from the studies below, described at the strength the study supports. Observational studies show associations, not proof of cause.' },
        {
          type: 'links',
          items: EVIDENCE.map((e) => ({ label: e.citation, href: e.url, note: `${e.claim} ${e.design}` })),
        },
      ],
    },
    {
      id: 'money',
      heading: 'How we make money',
      blocks: [
        { type: 'p', text: 'As an Amazon Associate, GearUpToFit earns from qualifying purchases. Affiliate links are marked "sponsored", and there is a disclosure next to them. Ranking is computed before any link is attached, so earning a commission cannot move a shoe up the list.' },
        { type: 'links', items: [{ label: 'Affiliate disclosure', href: EDITORIAL.links.affiliateDisclosure }, { label: 'Editorial policy', href: EDITORIAL.links.editorialPolicy }] },
      ],
    },
    {
      id: 'limits',
      heading: 'Limits',
      blocks: [
        {
          type: 'ul',
          items: [
            'Fit is personal. Try shoes on, walk and jog in them, and trust comfort over any score.',
            'Specs describe a men’s sample size and can change between versions.',
            '"Strong fit" says how well a shoe fits your answers, not how good the shoe is.',
          ],
        },
      ],
    },
    {
      id: 'corrections',
      heading: 'Corrections and updates',
      blocks: [
        { type: 'p', text: 'Spotted an out-of-date spec or a wrong photo? Tell us and we will fix it.' },
        { type: 'links', items: [{ label: 'Contact GearUpToFit', href: EDITORIAL.links.contact }, { label: 'About GearUpToFit', href: EDITORIAL.links.about }] },
      ],
    },
  ];
}
