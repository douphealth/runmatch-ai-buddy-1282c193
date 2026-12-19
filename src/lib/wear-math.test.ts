import { test } from 'vitest';
import assert from 'node:assert/strict';
import { runEngine, toSpecJson, InputError, wearClassForCatalogShoe } from '../../cloudflare/wear/wear-engine.js';

const base = (over = {}, shoe = {}) => ({
  unit: 'km',
  current_date: '2026-12-18',
  weekly_distance: 40,
  runs_per_week: 4,
  body_weight_band: 'average',
  primary_surface: 'road',
  shoes: [{ model: 'Daily Trainer', wear_class: 'eva_daily', logged_distance: 520, ...shoe }],
  ...over,
});

test('EVA daily at 520 km of 650 is AMBER with the right countdown', () => {
  const r = runEngine(base());
  const s = r.shoes[0];
  assert.equal(s.lifespan.adjusted_max_km, 650);
  assert.equal(s.wear_pct, 80);
  assert.equal(s.remaining.km, 130);
  assert.equal(s.weeks_remaining, 3.3); // 130 / 40 = 3.25
  assert.equal(s.projected_replacement_date, '2027-01-10'); // +23 days (22.75 rounded)
  assert.equal(r.status_tier, 'AMBER');
  assert.equal(s.next_checkin.at_pct, 90);
  assert.equal(s.is_estimate, false);
});

test('GREEN below 70% with a 70% check-in', () => {
  const r = runEngine(base({}, { logged_distance: 200 }));
  assert.equal(r.status_tier, 'GREEN');
  assert.equal(r.shoes[0].next_checkin.at_pct, 70);
  assert.equal(r.shoes[0].next_checkin.km, 455); // 70% of 650
  assert.equal(r.trigger_retention_alert, false);
});

test('RED at 90% and above, with no next check-in', () => {
  const r = runEngine(base({}, { logged_distance: 600 }));
  assert.equal(r.status_tier, 'RED');
  assert.equal(r.shoes[0].next_checkin, null);
});

test('modifiers stack and the result is clamped to the category range', () => {
  const r = runEngine(base({ body_weight_band: 'very_heavy', heavy_heel_strike: true, primary_surface: 'concrete' }, { wear_class: 'race_plated', logged_distance: 50 }));
  const l = r.shoes[0].lifespan;
  assert.equal(l.total_pct, -35); // load capped at -20, concrete -15
  assert.equal(l.adjusted_max_km, 200); // 300 * 0.65 = 195, clamped to 200
  assert.equal(l.clamped, true);
});

test('treadmill and a two-shoe rotation add life; weekly distance splits by runs', () => {
  const r = runEngine(base({ primary_surface: 'treadmill', weekly_distance: 60 }, {}));
  assert.equal(r.shoes[0].lifespan.adjusted_max_km, 683); // 650 * 1.05 = 682.5
  const r2 = runEngine({
    ...base({ weekly_distance: 60 }),
    shoes: [
      { model: 'A', wear_class: 'eva_daily', logged_distance: 100, runs_per_week: 4 },
      { model: 'B', wear_class: 'supercritical', logged_distance: 100, runs_per_week: 2 },
    ],
  });
  assert.equal(r2.shoes[0].lifespan.total_pct, 5);
  assert.equal(r2.shoes[0].weekly.km, 40);
  assert.equal(r2.shoes[1].weekly.km, 20);
  assert.equal(r2.shoes[0].is_estimate, true); // split share is an estimate...
  assert.equal(r2.shoes[0].weekly_estimated, true);
  assert.equal(r2.shoes[0].distance_estimated, false); // ...but the logged distance is not
});

test('one shoe every day with no rest day loses 10%', () => {
  const r = runEngine(base({ runs_per_week: 7 }));
  assert.equal(r.shoes[0].lifespan.adjusted_max_km, 585);
});

test('race within 28 days of the projected replacement date raises AMBER', () => {
  const r = runEngine(base({ upcoming_race: { name: 'City Half', date: '2027-01-20' } }, { logged_distance: 300 }));
  const s = r.shoes[0];
  // 350 km left at 40/wk = 8.75 weeks -> 2027-02-17; race is 28 days earlier
  assert.equal(s.projected_replacement_date, '2027-02-17');
  assert.equal(s.race_break_in_flag, true);
  assert.equal(r.status_tier, 'AMBER');
  const far = runEngine(base({ upcoming_race: { name: 'Spring Marathon', date: '2027-05-01' } }, { logged_distance: 300 }));
  assert.equal(far.shoes[0].race_break_in_flag, false);
  assert.equal(far.status_tier, 'GREEN');
  const past = runEngine(base({ upcoming_race: { name: 'Old', date: '2026-01-01' } }));
  assert.equal(past.race, null);
});

test('rotation conflict when two shoes reach 85% in the same 4-week window', () => {
  const r = runEngine({
    ...base({ weekly_distance: 40, runs_per_week: null }),
    shoes: [
      { model: 'A', wear_class: 'eva_daily', logged_distance: 520 },
      { model: 'B', wear_class: 'eva_daily', logged_distance: 530 },
    ],
  });
  assert.equal(r.rotation_conflict_flag, true);
  assert.deepEqual(r.rotation_conflicts[0].shoes, ['A', 'B']);
  const apart = runEngine({
    ...base({ weekly_distance: 40, runs_per_week: null }),
    shoes: [
      { model: 'A', wear_class: 'eva_daily', logged_distance: 520 },
      { model: 'B', wear_class: 'eva_daily', logged_distance: 50 },
    ],
  });
  assert.equal(apart.rotation_conflict_flag, false);
});

test('miles in, miles out, with km and mi on thresholds', () => {
  const r = runEngine(base({ unit: 'mi', weekly_distance: 25 }, { logged_distance: 300 }));
  const s = r.shoes[0];
  assert.equal(s.logged.value, 300);
  assert.equal(s.logged.km, 483);
  assert.equal(s.lifespan.adjusted_max.mi, 404);
  assert.equal(r.unit, 'mi');
});

test('unknown mileage is estimated from purchase date and weekly distance', () => {
  const r = runEngine(base({}, { logged_distance: null, purchase_date: '2026-09-18' }));
  const s = r.shoes[0];
  assert.equal(s.is_estimate, true);
  assert.equal(s.distance_estimated, true);
  assert.equal(s.logged.km, 520); // 13 weeks x 40
  assert.throws(() => runEngine(base({ weekly_distance: null }, { logged_distance: null, purchase_date: '2026-09-18' })), InputError);
});

test('major wear sign forces RED even at low distance', () => {
  const r = runEngine(base({}, { logged_distance: 150, wear_signs: ['outsole_worn_through'] }));
  assert.equal(r.status_tier, 'RED');
  const minor = runEngine(base({}, { logged_distance: 150, wear_signs: ['dead_bounce', 'not_a_sign'] }));
  assert.equal(minor.status_tier, 'AMBER');
  assert.deepEqual(minor.shoes[0].wear_signs, ['dead_bounce']);
});

test('new soreness: RED on a worn shoe, AMBER on a fresh one; clinical flag passes through', () => {
  assert.equal(runEngine(base({ new_soreness: true })).status_tier, 'RED');
  assert.equal(runEngine(base({ new_soreness: true }, { logged_distance: 100 })).status_tier, 'AMBER');
  assert.equal(runEngine(base({ clinical_symptoms: true }, { logged_distance: 100 })).clinical_override, true);
});

test('most urgent shoe is primary; retired shoes are ignored', () => {
  const r = runEngine({
    ...base(),
    shoes: [
      { id: 'a', model: 'A', wear_class: 'eva_daily', logged_distance: 100 },
      { id: 'b', model: 'B', wear_class: 'eva_daily', logged_distance: 610 },
      { id: 'c', model: 'C', wear_class: 'eva_daily', logged_distance: 900, retired: true },
    ],
  });
  assert.equal(r.primary_id, 'b');
  assert.equal(r.shoes.length, 2);
});

test('bad input is rejected with readable errors', () => {
  assert.throws(() => runEngine(null), InputError);
  assert.throws(() => runEngine(base({ shoes: [] })), /at least one shoe/i);
  assert.throws(() => runEngine(base({}, { wear_class: 'magic' })), /wear_class/);
  assert.throws(() => runEngine(base({}, { logged_distance: -5 })), /logged distance/);
  assert.throws(() => runEngine(base({ current_date: '18/12/2026' })), /YYYY-MM-DD/);
  assert.throws(() => runEngine(base({}, { purchase_date: '2027-06-01', logged_distance: null })), /future/);
});

test('spec JSON payload matches the original RunMatch json shape', () => {
  const r = runEngine(base());
  const j = toSpecJson(r, { picks: [] }, null);
  assert.deepEqual(Object.keys(j), [
    'status_tier', 'clinical_override', 'is_estimate', 'unit', 'current_shoe', 'logged_distance', 'adjusted_max_distance',
    'wear_pct', 'remaining_distance', 'weeks_remaining', 'projected_replacement_date', 'race_break_in_flag',
    'rotation_conflict_flag', 'trigger_retention_alert', 'next_checkin_distance', 'summary_reason', 'recommended_skus',
    'fallback_url', 'disclosure_required', 'clarifying_question',
  ]);
  assert.equal(j.disclosure_required, false);
});

test('catalog shoes map to wear classes', () => {
  assert.equal(wearClassForCatalogShoe({ category: 'trail' }), 'trail');
  assert.equal(wearClassForCatalogShoe({ category: 'race' }), 'race_plated');
  assert.equal(wearClassForCatalogShoe({ category: 'tempo', foam_class: null }), 'supercritical');
  assert.equal(wearClassForCatalogShoe({ category: 'daily', foam_class: null }), 'eva_daily');
});
