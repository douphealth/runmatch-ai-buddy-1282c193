import { afterEach, describe, expect, it } from 'vitest';
import { captureArticleStart, parseArticleStart, takeArticleStart } from './article-start';
import { quizSteps } from './quiz-data';

describe('first answer from an article link', () => {
  afterEach(() => { takeArticleStart(); window.history.replaceState(null, '', '/shoe-finder/'); });

  it('accepts every real option of the allowed questions', () => {
    for (const id of ['terrain', 'paceGoal', 'distance', 'feel', 'footType'])
      for (const o of quizSteps.find((s) => s.id === id)!.options!)
        expect(parseArticleStart(`#start=${id}:${o.value}`)).toEqual({ id, answers: { [id]: o.value } });
    expect(parseArticleStart('#start=weeklyMileage:30')).toEqual({ id: 'weeklyMileage', answers: { weeklyMileage: 30 } });
    expect(parseArticleStart('#start')).toEqual({ answers: {} });
  });

  it('never accepts a health answer, or anything else that is not on the list', () => {
    for (const o of quizSteps.find((s) => s.id === 'injuries')!.options!)
      expect(parseArticleStart(`#start=injuries:${o.value}`)).toBeNull();
    for (const h of ['#start=pronation:overpronation', '#start=budget:under-100', '#start=terrain:moon', '#start=weeklyMileage:33',
      '#start=weeklyMileage:500', '#start=terrain:road&injuries:knee-pain', '#start=__proto__:x', '#start=', '#faq', ''])
      expect(parseArticleStart(h)).toBeNull();
  });

  it('cleans the address, keeps the campaign, and gives the answer once', () => {
    window.history.replaceState(null, '', '/shoe-finder/?utm_source=article#start=terrain:trail');
    captureArticleStart();
    expect(window.location.hash).toBe('');
    expect(window.location.search).toBe('?utm_source=article');
    expect(takeArticleStart()).toEqual({ id: 'terrain', answers: { terrain: 'trail' } });
    expect(takeArticleStart()).toBeNull();
  });

  it('leaves other fragments alone', () => {
    window.history.replaceState(null, '', '/shoe-finder/#faq');
    captureArticleStart();
    expect(window.location.hash).toBe('#faq');
  });
});
