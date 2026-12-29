/**
 * One test (or more) for every fault found in the December 2026 review of the Shoe Finder.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { BRANDS, getBrandCount } from './brands';
import { getDynamicFAQs } from './dynamic-faqs';
import { getInjuryArticles, getRecommendedArticles } from './article-links';
import { resultSeo } from './page-seo';
import { buildLandingPage, buildPrerenderedPage } from './prerender-seo';
import { CANONICAL_SLUGS } from './canonical-slugs';
import { clearHealthAnswers, getHealthAnswers, purgeLegacyHealthData, scrubUrl, setHealthAnswers } from './private-answers';
import { answersFromSlug, decodeAnswers, defaultAnswers, encodeAnswers, generateSlug, popularBrands, quizSteps, type QuizAnswers } from './quiz-data';
import { saveProgress } from './quiz-progress';
import { generateRecommendation } from './recommendation-engine';
import { getSafetyNotice, getStopAdvice, getTriage } from './safety';
import { scoreShoes, SCORING_WEIGHTS, TIE_MARGIN } from './scoring-engine';
import { shoeDatabase } from './shoe-database';
import { getShoeParts, shoeShape } from './shoe-map';
import { buildRotation, buildShortlist, tieSentence, whatIfs } from './shortlist';

const runner = (o: Partial<QuizAnswers> = {}): QuizAnswers => ({
  ...defaultAnswers, footType: 'neutral', pronation: 'unsure', weeklyMileage: 25, distance: '10k', terrain: 'road', paceGoal: 'moderate', injuries: ['none'], brand: [], budget: [], ...o,
});

const RUNNERS: Record<string, QuizAnswers> = {
  'new runner': runner({ paceGoal: 'easy', weeklyMileage: 8, distance: '5k' }),
  'heavy runner who likes it soft': runner({ feel: 'soft', weeklyMileage: 20 }),
  'wide feet': runner({ footType: 'wide' }),
  trail: runner({ terrain: 'trail', distance: 'half-marathon' }),
  'marathon race day': runner({ paceGoal: 'race', distance: 'marathon', weeklyMileage: 70 }),
  bunion: runner({ injuries: ['bunion'] }),
  'heel pain': runner({ injuries: ['plantar-fasciitis'] }),
  'tiny budget, trail, wide': runner({ budget: ['under-100'], terrain: 'trail', footType: 'wide' }),
  'tiny budget': runner({ budget: ['under-100'] }),

  'back after an injury': runner({ injuries: ['returning'], weeklyMileage: 5, paceGoal: 'easy' }),
  'walking only': runner({ paceGoal: 'walk', distance: 'mixed', weeklyMileage: 15 }),
  'likes the pair they own': runner({ currentShoe: 'nike-pegasus-41' }),
  'pair they own was too firm': runner({ currentShoe: 'nike-pegasus-41', currentShoeIssues: ['too-firm'] }),
  'one brand only': runner({ brand: ['hoka'] }),
  'flat and rolls in': runner({ footType: 'flat', pronation: 'overpronation' }),
  track: runner({ terrain: 'track', paceGoal: 'tempo', distance: '5k' }),
};
const STOP: Record<string, QuizAnswers> = {
  'strong pain': runner({ injuries: ['red-flag'] }),
  'strong pain and a known problem': runner({ injuries: ['knee-pain', 'red-flag'] }),
  'diabetes with loss of feeling': runner({ injuries: ['numb-feet'] }),
};
const HEALTH_WORDS = /injur|knee-pain|achilles|plantar|bunion|shin-splints|it-band|red-flag|numb/i;

beforeEach(() => {
  clearHealthAnswers();
  localStorage.clear();
  sessionStorage.clear();
});

describe('fault 1: health answers stay out of links, titles, storage and statistics', () => {
  const hurt = runner({ injuries: ['knee-pain', 'bunion', 'red-flag'] });
  it('the link and its address part are the same with and without a health answer', () => {
    expect(encodeAnswers(hurt)).toBe(encodeAnswers(runner()));
    expect(generateSlug(hurt)).toBe(generateSlug(runner()));
    expect(atob(encodeAnswers(hurt))).not.toMatch(HEALTH_WORDS);
  });
  it('health answers in an old link are ignored and removed from the address', () => {
    const old = btoa(JSON.stringify({ ...hurt }));
    expect(decodeAnswers(old)!.injuries).toEqual([]);
    const clean = scrubUrl('https://gearuptofit.com/shoe-finder/results/x?d=' + encodeURIComponent(old) + '&utm_source=a');
    expect(atob(decodeURIComponent(clean.match(/d=([^&]+)/)![1]))).not.toMatch(HEALTH_WORDS);
    expect(clean).toContain('utm_source=a');
    window.history.replaceState(null, '', '/results/x?d=' + encodeURIComponent(old));
    localStorage.setItem('runmatch.saved.v1', JSON.stringify([{ url: '/results/x?d=' + encodeURIComponent(old) }]));
    localStorage.setItem('runmatch.progress.v1', JSON.stringify({ answers: hurt }));
    purgeLegacyHealthData();
    for (const text of [window.location.search, localStorage.getItem('runmatch.saved.v1')!]) {
      expect(atob(decodeURIComponent(text.match(/d=([^&"]+)/)![1]))).not.toMatch(HEALTH_WORDS);
    }
    expect(localStorage.getItem('runmatch.progress.v1')).toBeNull();
    window.history.replaceState(null, '', '/');
  });
  it('page title, description and structured data do not change', () => {
    const slug = generateSlug(hurt);
    expect(JSON.stringify(resultSeo(slug, hurt, { personalized: true }))).toBe(JSON.stringify(resultSeo(slug, runner({ injuries: [] }), { personalized: true })));
  });
  it('they live in this tab only', () => {
    setHealthAnswers(['knee-pain', 'made-up']);
    expect(getHealthAnswers()).toEqual(['knee-pain']);
    saveProgress({ step: 'injuries', answers: hurt });
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/knee-pain|bunion|red-flag/);
    clearHealthAnswers();
    expect(getHealthAnswers()).toBeNull();
  });
  it('no reading link names a condition', () => {
    for (const i of quizSteps.find((s) => s.id === 'injuries')!.options!) {
      const urls = [...getInjuryArticles([i.value]), ...getRecommendedArticles(runner({ injuries: [i.value] }))].map((a) => a.url).join(' ');
      expect(urls, i.value).not.toMatch(/plantar|achilles|knee|bunion|shin|numb/i);
    }
  });
});

describe('fault 2: the words describe the shoe that is shown first', () => {
  it.each(Object.entries(RUNNERS))('%s', (_n, a) => {
    const top = buildShortlist(a).picks[0].scored.shoe;
    const rec = generateRecommendation(a);
    expect(rec.shoeProfile.dropRange).toMatch(new RegExp(`^${top.dropMM} mm`));
    // the trial sentence names the drops that were studied; everything else is about this shoe
    const text = [rec.shoeProfile.summary, rec.whyItWorks, rec.categoryExplanation].join(' ').replace(/In a trial of[^.]*\./, '');
    expect(text).not.toMatch(/\ba 8 mm|\ban (?!8|11)\d+ mm/);
    for (const m of text.matchAll(/(\d+)\s?mm/g)) expect(Number(m[1]), text).toBe(top.dropMM);
  });
});

describe('fault 3: the weights follow the evidence', () => {
  it('surface, use, feel and width lead; gait is a footnote', () => {
    const w = SCORING_WEIGHTS;
    expect(w.pronation).toBeLessThanOrEqual(0.05);
    for (const k of ['terrain', 'pace', 'feel', 'footType'] as const) expect(w[k]).toBeGreaterThan(2 * w.pronation);
    expect(w).not.toHaveProperty('injury');
  });
  it('arch height does not move any score', () => {
    const map = (f: string) => scoreShoes(runner({ footType: f })).map((s) => [s.shoe.id, s.score.toFixed(9)]).sort();
    expect(map('flat')).toEqual(map('neutral'));
    expect(map('high-arch')).toEqual(map('neutral'));
  });
});

describe('fault 4: ties are shown as ties, and the picks differ', () => {
  it.each(Object.entries(RUNNERS))('%s', (_n, a) => {
    const list = buildShortlist(a);
    expect(list.picks.length).toBeGreaterThanOrEqual(_n.startsWith('tiny budget')||_n==='track'?1:2);
    expect(list.picks.length).toBeLessThanOrEqual(3);
    expect(new Set(list.picks.map((p) => p.scored.shoe.id)).size).toBe(list.picks.length);
    const roles = list.picks.filter((p) => p.role !== 'above-range').map((p) => p.label);
    expect(new Set(roles).size).toBe(roles.length);
    for (const p of list.picks.slice(1)) {
      expect(p.difference.length).toBeGreaterThan(5);
      expect(p.chooseIf.length).toBeGreaterThan(5);
    }
    if (list.tied > 1 && !list.keep) expect(tieSentence(list)).toMatch(new RegExp(String(list.tied) + '|equally|tie', 'i'));
    expect(JSON.stringify([tieSentence(list), list.notes])).not.toMatch(/%/);
  });
  it('a gap smaller than the margin is called a tie', () => {
    const list = buildShortlist(runner());
    expect(TIE_MARGIN).toBeGreaterThan(0.01);
    expect(list.tied).toBeGreaterThan(1);
  });
  it('no public page prints a match percentage', () => {
    for (const slug of CANONICAL_SLUGS.slice(0, 12)) {
      expect(buildPrerenderedPage(slug, answersFromSlug(slug)!).bodyHtml, slug).not.toMatch(/\d+% ?match/i);
    }
  });
});

describe('fault 5: one name', () => {
  it('pages, titles and questions say Shoe Finder', () => {
    const landing = buildLandingPage();
    expect(landing.headTags + landing.bodyHtml).not.toMatch(/RunMatch AI/);
    expect(landing.bodyHtml).toContain('Shoe Finder');
    expect(JSON.stringify(getDynamicFAQs(runner()))).not.toMatch(/RunMatch/);
  });
});

describe('warning signs lead to a clinician, not to a shoe', () => {
  it.each(Object.entries(STOP))('%s', (_n, a) => {
    expect(getTriage(a).stop).toBe(true);
    const list = buildShortlist(a);
    expect(list.stop).toBe(true);
    expect(list.picks).toEqual([]);
    expect(whatIfs(a)).toEqual([]);
    const advice = getStopAdvice(a)!;
    expect(advice.steps.join(' ')).toMatch(/doctor|podiatrist|physiotherapist/);
    expect(advice.urgent).toMatch(/urgent medical help/);
  });
  it('a milder problem keeps race and speed shoes out of every slot', () => {
    for (const i of ['plantar-fasciitis', 'achilles', 'knee-pain', 'returning', 'bunion']) {
      const a = runner({ injuries: [i], paceGoal: 'race', weeklyMileage: 60 });
      const r = buildRotation(a);
      const all = [...buildShortlist(a).picks.map((p) => p.scored), r.primary, r.speed, r.longRun].filter(Boolean);
      for (const s of all) expect(['race', 'speed'], i + ' ' + s!.shoe.id).not.toContain(s!.shoe.category);
      expect(getSafetyNotice(a)).not.toBeNull();
    }
  });
});

describe('sixteen different people get an answer that can work for them', () => {
  it.each(Object.entries(RUNNERS))('%s: right surface, right width, current model', (_n, a) => {
    for (const { scored } of buildShortlist(a).picks) {
      if (a.terrain === 'trail') expect(scored.shoe.terrain).toContain('trail');
      if (a.terrain === 'road') expect(scored.shoe.terrain).toContain('road');
      if (a.footType === 'wide' || a.injuries.includes('bunion')) expect(scored.shoe.widthOptions, scored.shoe.id).toBe(true);
      if (scored.newerVersion) expect(scored.watchOuts.join(' ')).toMatch(/Older model/);
      if (a.paceGoal === 'walk') expect(['race', 'speed']).not.toContain(scored.shoe.category);
    }
  });
  it('nothing is called faster than a race shoe', () => {
    for (const p of buildShortlist(RUNNERS['marathon race day']).picks) expect(p.label).not.toBe('Faster');
  });
  it('someone who likes their pair is told so', () => {
    expect(buildShortlist(RUNNERS['likes the pair they own']).keep?.current.id).toBe('nike-pegasus-41');
  });
  it('a promise to change the answer is kept', () => {
    for (const a of Object.values(RUNNERS)) {
      const now = buildShortlist(a).picks[0].scored.shoe.id;
      for (const w of whatIfs(a)) {
        if (!w.shoe) continue;
        const then = buildShortlist({ ...a, [w.key]: w.value }).picks[0].scored.shoe.id;
        expect(then).toBe(w.shoe.id);
        expect(then).not.toBe(now);
      }
    }
  });
  it('every brand page and every brand answer has shoes behind it', () => {
    const brands = new Set(shoeDatabase.map((s) => s.brand.toLowerCase()));
    for (const b of popularBrands) expect(brands.has(b.toLowerCase()), b).toBe(true);
    for (const b of BRANDS) expect(getBrandCount(b), b.slug).toBeGreaterThan(0);
  });
});

describe('the drawn shoe', () => {
  it.each(Object.entries(RUNNERS))('%s: the parts explain the score and nothing is counted twice', (_n, a) => {
    const top = buildShortlist(a).picks[0].scored;
    const parts = getShoeParts(top, a);
    expect(parts).toHaveLength(6);
    const total = parts.reduce((s, p) => s + p.points, 0);
    expect(total).toBeGreaterThan(65);
    expect(total).toBeLessThanOrEqual(100);
    expect(parts.find((p) => p.id === 'heel')!.points).toBe(0);
  });
  it('is drawn from the numbers of the shoe', () => {
    for (const s of shoeDatabase) {
      const d = shoeShape(s);
      expect(JSON.stringify(d), s.id).not.toMatch(/NaN|undefined|null/);
      if (s.dropMM > 0) expect(d.heelTop).toBeLessThan(d.foreTop);
    }
  });
});
