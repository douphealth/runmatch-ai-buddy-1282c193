import { describe, expect, it } from 'vitest';
import { checkWear, formatIsoDate, tierForPct, wearClassForShoe, wearMethodNote } from './wear-check';
import { decodeAnswers, encodeAnswers, type QuizAnswers } from './quiz-data';

const road = { category: 'daily' as const, terrain: ['road' as const] };
const answers = { terrain: 'road', weeklyMileage: 30 };
const today = new Date(Date.UTC(2026, 11, 18));

describe('wear check', () => {
  it('maps database categories to lifespan classes', () => {
    expect(wearClassForShoe({ category: 'race' })).toBe('race_plated');
    expect(wearClassForShoe({ category: 'trail' })).toBe('trail');
    expect(wearClassForShoe({ category: 'speed' })).toBe('supercritical');
    expect(wearClassForShoe({ category: 'max-cushion' })).toBe('eva_daily');
    expect(wearClassForShoe({ category: 'stability' })).toBe('eva_daily');
  });

  it('uses the class midpoint and the tier thresholds', () => {
    expect(tierForPct(69)).toBe('green');
    expect(tierForPct(70)).toBe('amber');
    expect(tierForPct(89)).toBe('amber');
    expect(tierForPct(90)).toBe('red');

    const w = checkWear(road, 325, answers, today); // 650 km midpoint
    expect(w.lifespanKm).toBe(650);
    expect(w.wearPct).toBe(50);
    expect(w.tier).toBe('green');
    expect(w.remainingKm).toBe(325);
    expect(w.weeksRemaining).toBeCloseTo(10.8, 1);
    expect(w.replaceBy).toBe('2027-03-04');
    expect(w.nextCheckKm).toBe(455);
    expect(w.advice).toContain('check again at 455 km');
  });

  it('turns amber at 70% and red at 90%', () => {
    expect(checkWear(road, 460, answers, today).tier).toBe('amber');
    const red = checkWear(road, 700, answers, today);
    expect(red.tier).toBe('red');
    expect(red.remainingKm).toBe(0);
    expect(red.nextCheckKm).toBeNull();
    expect(red.headline).toContain('past its typical lifespan');
  });

  it('gives race shoes a much shorter life', () => {
    const w = checkWear({ category: 'race', terrain: ['road'] }, 250, answers, today);
    expect(w.lifespanKm).toBe(300);
    expect(w.tier).toBe('amber');
  });

  it('adjusts for track running and for road shoes used on trails, within the class range', () => {
    expect(checkWear(road, 100, { terrain: 'track', weeklyMileage: 30 }, today).lifespanKm).toBe(683);
    const trail = checkWear(road, 100, { terrain: 'trail', weeklyMileage: 30 }, today);
    expect(trail.lifespanKm).toBe(585);
    expect(wearMethodNote(trail)).toContain('a road shoe used on trails (-10%)');
    // A trail shoe on trails is not penalised.
    expect(checkWear({ category: 'trail', terrain: ['trail'] }, 100, { terrain: 'trail', weeklyMileage: 30 }, today).adjustments).toEqual([]);
  });

  it('has no date when the runner logs no weekly distance', () => {
    const w = checkWear(road, 100, { terrain: 'road', weeklyMileage: 0 }, today);
    expect(w.weeksRemaining).toBeNull();
    expect(w.replaceBy).toBeNull();
  });

  it('formats dates without depending on locale or time zone', () => {
    expect(formatIsoDate('2027-02-02')).toBe('2 February 2027');
  });
});

describe('current shoe distance in shared links', () => {
  const base: QuizAnswers = {
    footType: 'neutral',
    pronation: 'neutral',
    weeklyMileage: 30,
    distance: '10k',
    terrain: 'road',
    paceGoal: 'moderate',
    injuries: [],
    brand: [],
    budget: [],
  };

  it('round-trips with the shoe and is dropped without it', () => {
    const withShoe = decodeAnswers(encodeAnswers({ ...base, currentShoe: 'nike-pegasus-41', currentShoeKm: 412.4 }));
    expect(withShoe?.currentShoeKm).toBe(412);
    const noShoe = decodeAnswers(encodeAnswers({ ...base, currentShoeKm: 400 }));
    expect(noShoe?.currentShoeKm).toBeUndefined();
  });

  it('rejects junk and caps hand-edited values', () => {
    const raw = (km: unknown) => btoa(JSON.stringify({ ...base, currentShoe: 'nike-pegasus-41', currentShoeKm: km }));
    expect(decodeAnswers(raw('lots'))?.currentShoeKm).toBeUndefined();
    expect(decodeAnswers(raw(-5))?.currentShoeKm).toBeUndefined();
    expect(decodeAnswers(raw(999999))?.currentShoeKm).toBe(5000);
  });
});
