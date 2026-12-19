// RunMatch wear engine: every number the runner sees comes from here, not from the model.
// Pure functions, no I/O. Distances are handled in km internally and reported in the
// runner's unit (plus km and mi on the key thresholds).

export const KM_PER_MI = 1.609344;

/** Baseline lifespan ranges (km). Typical industry estimates, not guarantees. */
export const WEAR_CLASSES = {
  eva_daily: { label: 'Standard EVA daily trainer', min: 500, max: 800 },
  supercritical: { label: 'Supercritical / TPU daily or tempo shoe', min: 650, max: 900 },
  race_plated: { label: 'Carbon-plated / PEBA race shoe', min: 200, max: 400 },
  trail: { label: 'Trail shoe (lugs + foam)', min: 480, max: 720 },
};

/** Visible wear signs. Major ones mean the shoe is done regardless of distance. */
export const WEAR_SIGNS = {
  outsole_worn_through: { label: 'Outsole worn through to the midsole', major: true },
  midsole_collapsed: { label: 'Midsole visibly compressed or the shoe tilts on a flat surface', major: true },
  heel_counter_collapse: { label: 'Heel counter has collapsed', major: true },
  midsole_creasing: { label: 'Deep midsole creasing', major: false },
  dead_bounce: { label: 'Feels flat or dead compared with new', major: false },
  outsole_bald_spots: { label: 'Bald spots on the outsole', major: false },
};

export const BODY_WEIGHT_BANDS = ['light', 'average', 'heavy', 'very_heavy'];
export const SURFACES = ['road', 'concrete', 'treadmill', 'track', 'soft', 'trail_smooth', 'trail_technical', 'mixed'];

const SURFACE_PCT = { concrete: -15, trail_technical: -15, treadmill: 5, track: 5, soft: 5 };
const SURFACE_LABEL = {
  concrete: 'mostly rough concrete',
  trail_technical: 'mostly technical, rocky trail',
  treadmill: 'mostly treadmill',
  track: 'mostly track',
  soft: 'mostly soft surfaces (grass, turf)',
};

const RACE_WINDOW_DAYS = 28; // break in a new pair ~3-4 weeks before race day
const CONFLICT_WINDOW_DAYS = 28; // two shoes reaching 85% this close together
const CONFLICT_HORIZON_DAYS = 84; // only flag conflicts within the next 12 weeks

export class InputError extends Error {}

// ---------- small helpers ----------

const round = (n, d = 0) => Math.round(n * 10 ** d) / 10 ** d;
const toKm = (v, unit) => (unit === 'mi' ? v * KM_PER_MI : v);
const fromKm = (km, unit) => (unit === 'mi' ? km / KM_PER_MI : km);
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const dayMs = 86_400_000;
const parseDate = (s) => Date.parse(`${s}T00:00:00Z`);
const addDays = (s, days) => new Date(parseDate(s) + Math.round(days) * dayMs).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / dayMs);
const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

function both(km, unit) {
  return { value: round(fromKm(km, unit)), km: round(km), mi: round(km / KM_PER_MI) };
}

/** Pick the wear class for a catalog shoe (see scripts/build-catalog.mjs for its fields). */
export function wearClassForCatalogShoe(shoe) {
  if (shoe.category === 'trail') return 'trail';
  if (shoe.category === 'race' || (shoe.plated && shoe.foam_class === 'peba')) return 'race_plated';
  if (shoe.foam_class === 'supercritical_tpu' || shoe.foam_class === 'peba' || shoe.category === 'tempo') return 'supercritical';
  return 'eva_daily'; // unknown foam: the shorter, more cautious range
}

// ---------- validation ----------

/**
 * Normalises and validates raw input. Throws InputError with a runner-readable message.
 * @param {any} raw
 */
export function normaliseInput(raw) {
  if (!raw || typeof raw !== 'object') throw new InputError('Send the shoe details as a JSON object.');
  const unit = raw.unit === 'mi' ? 'mi' : 'km';
  const current_date = raw.current_date ?? new Date().toISOString().slice(0, 10);
  if (!isDate(current_date)) throw new InputError('current_date must be YYYY-MM-DD.');

  const weekly = num(raw.weekly_distance);
  if (weekly !== null && (!(weekly >= 0) || weekly > 400)) throw new InputError('Weekly distance must be between 0 and 400.');

  const band = raw.body_weight_band ?? 'average';
  if (!BODY_WEIGHT_BANDS.includes(band)) throw new InputError(`body_weight_band must be one of ${BODY_WEIGHT_BANDS.join(', ')}.`);
  const surface = raw.primary_surface ?? 'road';
  if (!SURFACES.includes(surface)) throw new InputError(`primary_surface must be one of ${SURFACES.join(', ')}.`);

  let race = null;
  if (raw.upcoming_race?.date) {
    if (!isDate(raw.upcoming_race.date)) throw new InputError('Race date must be YYYY-MM-DD.');
    if (daysBetween(current_date, raw.upcoming_race.date) >= 0) {
      race = {
        name: String(raw.upcoming_race.name ?? '').slice(0, 80) || 'your race',
        date: raw.upcoming_race.date,
        distance_km: num(raw.upcoming_race.distance_km),
      };
    }
  }

  const shoesRaw = Array.isArray(raw.shoes) ? raw.shoes : [];
  if (shoesRaw.length === 0) throw new InputError('Add at least one shoe.');
  if (shoesRaw.length > 6) throw new InputError('Up to 6 shoes at a time.');

  const shoes = shoesRaw.map((s, i) => {
    const name = String(s.model ?? '').trim().slice(0, 80) || `Shoe ${i + 1}`;
    const wear_class = s.wear_class ?? 'eva_daily';
    if (!Object.hasOwn(WEAR_CLASSES, wear_class)) throw new InputError(`${name}: wear_class must be one of ${Object.keys(WEAR_CLASSES).join(', ')}.`);
    const logged = num(s.logged_distance);
    if (logged !== null && (!(logged >= 0) || logged > 10000)) throw new InputError(`${name}: logged distance must be between 0 and 10000.`);
    const purchase_date = s.purchase_date || null;
    if (purchase_date !== null && (!isDate(purchase_date) || daysBetween(purchase_date, current_date) < 0)) {
      throw new InputError(`${name}: purchase date must be YYYY-MM-DD and not in the future.`);
    }
    const runs = num(s.runs_per_week);
    if (runs !== null && (!(runs >= 0) || runs > 21)) throw new InputError(`${name}: runs per week must be between 0 and 21.`);
    const shoeWeekly = num(s.weekly_distance);
    if (shoeWeekly !== null && (!(shoeWeekly >= 0) || shoeWeekly > 400)) throw new InputError(`${name}: weekly distance must be between 0 and 400.`);
    const signs = (Array.isArray(s.wear_signs) ? s.wear_signs : []).filter((k) => Object.hasOwn(WEAR_SIGNS,k));
    return {
      id: String(s.id ?? `shoe-${i + 1}`).slice(0, 60),
      model: name,
      sku: typeof s.sku === 'string' ? s.sku.slice(0, 80) : null,
      wear_class,
      logged_km: logged === null ? null : toKm(logged, unit),
      purchase_date,
      runs_per_week: runs,
      weekly_km: shoeWeekly === null ? null : toKm(shoeWeekly, unit),
      retired: Boolean(s.retired),
      wear_linked_discomfort: s.wear_linked_discomfort === true,
      wear_signs: [...new Set(signs)],
    };
  });

  const active = shoes.filter((s) => !s.retired);
  if (active.length === 0) throw new InputError('At least one shoe must be active (not retired).');

  return {
    unit,
    current_date,
    weekly_km: weekly === null ? null : toKm(weekly, unit),
    runs_per_week: num(raw.runs_per_week),
    body_weight_band: band,
    heavy_heel_strike: Boolean(raw.heavy_heel_strike),
    primary_surface: surface,
    upcoming_race: race,
    new_soreness: Boolean(raw.new_soreness),
    clinical_symptoms: Boolean(raw.clinical_symptoms),
    shoes,
  };
}

// ---------- core math ----------

/** Step 1: adjusted lifespan for one shoe, with every modifier listed. */
export function adjustedMax(shoe, runner, activeCount) {
  const cls = WEAR_CLASSES[shoe.wear_class];
  const midpoint = (cls.min + cls.max) / 2;
  const modifiers = [];

  // Load: higher body weight and/or heavy heel strike, -10% to -20% combined.
  let load = 0;
  if (runner.body_weight_band === 'heavy') load -= 10;
  if (runner.body_weight_band === 'very_heavy') load -= 20;
  if (runner.heavy_heel_strike) load -= 10;
  load = Math.max(load, -20);
  if (load) {
    const why = [runner.body_weight_band !== 'average' && runner.body_weight_band !== 'light' ? 'higher body weight' : null, runner.heavy_heel_strike ? 'heavy heel strike' : null]
      .filter(Boolean).join(' + ');
    modifiers.push({ label: why, pct: load });
  }

  const surfacePct = SURFACE_PCT[runner.primary_surface];
  if (surfacePct) modifiers.push({ label: SURFACE_LABEL[runner.primary_surface], pct: surfacePct });

  const runs = shoe.runs_per_week ?? runner.runs_per_week;
  if (activeCount >= 2) modifiers.push({ label: `${activeCount}-shoe rotation (foam gets 24-48 h to recover)`, pct: 5 });
  else if (runs !== null && runs >= 7) modifiers.push({ label: 'one shoe worn every day with no rest day', pct: -10 });

  const totalPct = modifiers.reduce((sum, m) => sum + m.pct, 0);
  const raw = midpoint * (1 + totalPct / 100);
  const km = Math.min(cls.max, Math.max(cls.min, raw));
  return {
    wear_class: shoe.wear_class,
    class_label: cls.label,
    range_km: [cls.min, cls.max],
    midpoint_km: midpoint,
    modifiers,
    total_pct: totalPct,
    clamped: km !== raw,
    adjusted_max_km: round(km),
  };
}

/** Weekly km that land on this shoe. */
function weeklyShare(shoe, runner, active) {
  if (shoe.weekly_km !== null) return { km: shoe.weekly_km, how: 'given for this shoe' };
  if (runner.weekly_km === null) return { km: null, how: 'unknown' };
  if (active.length === 1) return { km: runner.weekly_km, how: 'all weekly distance' };
  const assigned = active.reduce((sum,s) => sum + (s.weekly_km ?? 0), 0);
  const remaining = runner.weekly_km - assigned;
  if (remaining < 0) throw new InputError('Weekly shoe distances exceed the total.');
  const unassigned = active.filter(s => s.weekly_km === null);
  const runs = unassigned.map((s) => s.runs_per_week);
  if (runs.every((r) => r !== null) && runs.reduce((a, b) => a + b, 0) > 0) {
    const share = (shoe.runs_per_week ?? 0) / runs.reduce((a, b) => a + b, 0);
    return { km: remaining * share, how: 'split by runs per week' };
  }
  return { km: remaining / unassigned.length, how: `split evenly across ${unassigned.length} shoes` };
}

const TIER_RANK = { GREEN: 0, AMBER: 1, RED: 2 };

/** Steps 2 and the decision state machine for one shoe. */
function assessShoe(shoe, runner, active) {
  const adj = adjustedMax(shoe, runner, active.length);
  const weekly = weeklyShare(shoe, runner, active);

  let loggedKm = shoe.logged_km;
  let distance_estimated = false;
  if (loggedKm === null) {
    if (!shoe.purchase_date || weekly.km === null) {
      throw new InputError(`${shoe.model}: give the distance logged, or the purchase date and weekly distance so it can be estimated.`);
    }
    loggedKm = weekly.km * (daysBetween(shoe.purchase_date, runner.current_date) / 7);
    distance_estimated = true;
  }
  const weekly_estimated = weekly.km !== null && weekly.how !== 'given for this shoe' && weekly.how !== 'all weekly distance';
  const is_estimate = distance_estimated || weekly_estimated;

  const wear_pct = Math.floor(loggedKm * 1000 / adj.adjusted_max_km) / 10;
  const remainingKm = Math.max(0, adj.adjusted_max_km - loggedKm);
  const weeksExact = weekly.km && weekly.km > 0 ? remainingKm / weekly.km : null;
  const weeks_remaining = weeksExact === null ? null : round(weeksExact, 1);
  const projected_replacement_date = weeksExact === null ? null : addDays(runner.current_date, weeksExact * 7);

  let race_break_in_flag = false;
  let race_gap_days = null;
  if (runner.upcoming_race && projected_replacement_date) {
    race_gap_days = daysBetween(projected_replacement_date, runner.upcoming_race.date);
    race_break_in_flag = Math.abs(race_gap_days) <= RACE_WINDOW_DAYS;
  }

  const majorSigns = shoe.wear_signs.filter((k) => WEAR_SIGNS[k].major);
  const minorSigns = shoe.wear_signs.filter((k) => !WEAR_SIGNS[k].major);
  const reasons = [];
  let tier = 'GREEN';
  const raise = (t, why) => {
    reasons.push(why);
    if (TIER_RANK[t] > TIER_RANK[tier]) tier = t;
  };
  if (wear_pct >= 90) raise('RED', `wear at ${wear_pct}% (90% or more)`);
  else if (wear_pct >= 70) raise('AMBER', `wear at ${wear_pct}% (70-89%)`);
  if (majorSigns.length) raise('RED', `visible breakdown: ${majorSigns.map((k) => WEAR_SIGNS[k].label.toLowerCase()).join('; ')}`);
  if (minorSigns.length) raise('AMBER', `early wear signs: ${minorSigns.map((k) => WEAR_SIGNS[k].label.toLowerCase()).join('; ')}`);
  if (race_break_in_flag) raise('AMBER', `${runner.upcoming_race.name} is within ${RACE_WINDOW_DAYS} days of the projected replacement date`);
  if (shoe.wear_linked_discomfort) raise('RED', 'new discomfort linked to this pair');
  if (runner.new_soreness) {
    // New aches are only blamed on the shoe when the shoe also shows wear; on a fresh shoe the
    // likelier cause is training load, so it stays AMBER (never GREEN, per the spec).
    if (wear_pct >= 70 || shoe.wear_signs.length) raise('RED', 'new post-run discomfort on a worn shoe');
    else raise('AMBER', 'new post-run discomfort, though this shoe shows little wear');
  }

  const checkinPct = tier === 'GREEN' ? 70 : tier === 'AMBER' ? 90 : null;
  const checkinKm = checkinPct === null ? null : (adj.adjusted_max_km * checkinPct) / 100;
  const pct85Km = adj.adjusted_max_km * 0.85;
  const days_to_85 = loggedKm >= pct85Km ? 0 : weekly.km > 0 ? ((pct85Km - loggedKm) / weekly.km) * 7 : null;

  const u = runner.unit;
  return {
    id: shoe.id,
    model: shoe.model,
    sku: shoe.sku,
    status_tier: tier,
    status_reasons: reasons,
    is_estimate, // either of the two below
    distance_estimated, // logged distance came from purchase date x weekly distance
    weekly_estimated, // weekly distance on this shoe was split from the total
    lifespan: { ...adj, adjusted_max: both(adj.adjusted_max_km, u) },
    logged: both(loggedKm, u),
    wear_pct,
    remaining: both(remainingKm, u),
    weekly: weekly.km === null ? null : { ...both(weekly.km, u), how: weekly.how },
    weeks_remaining,
    projected_replacement_date,
    race_break_in_flag,
    race_gap_days,
    next_checkin: checkinPct === null ? null : { at_pct: checkinPct, ...both(checkinKm, u), reached: loggedKm >= checkinKm },
    date_85_pct: days_to_85 === null ? null : addDays(runner.current_date, days_to_85),
    wear_signs: shoe.wear_signs,
  };
}

/** Step 3: two active shoes reaching 85% within the same 4-week window (and within 12 weeks). */
function rotationConflicts(assessed, today) {
  const dated = assessed.filter((s) => s.date_85_pct);
  const out = [];
  for (let i = 0; i < dated.length; i++) {
    for (let j = i + 1; j < dated.length; j++) {
      const a = dated[i];
      const b = dated[j];
      const gap = Math.abs(daysBetween(a.date_85_pct, b.date_85_pct));
      const first = [a.date_85_pct, b.date_85_pct].sort()[0];
      if (gap <= CONFLICT_WINDOW_DAYS && daysBetween(today, first) <= CONFLICT_HORIZON_DAYS) {
        out.push({ shoes: [a.model, b.model], dates_85_pct: [a.date_85_pct, b.date_85_pct], gap_days: gap });
      }
    }
  }
  return out;
}

/**
 * Runs the full engine. `raw` follows the shape documented in README.md.
 * Returns every shoe's assessment, the primary (most urgent) shoe and the overall flags.
 */
export function runEngine(raw) {
  const runner = normaliseInput(raw);
  const active = runner.shoes.filter((s) => !s.retired);
  if (new Set(active.map(s => s.id)).size !== active.length) throw new InputError('Use unique shoe IDs.');
  const shoes = active.map((s) => assessShoe(s, runner, active));
  const primary = [...shoes].sort((a, b) => TIER_RANK[b.status_tier] - TIER_RANK[a.status_tier] || b.wear_pct - a.wear_pct)[0];
  const conflicts = rotationConflicts(shoes, runner.current_date);
  const status_tier = primary.status_tier;
  return {
    engine_version: '1.0.0',
    unit: runner.unit,
    current_date: runner.current_date,
    status_tier,
    clinical_override: runner.clinical_symptoms,
    primary_id: primary.id,
    shoes,
    rotation_conflict_flag: conflicts.length > 0,
    rotation_conflicts: conflicts,
    race: runner.upcoming_race,
    trigger_retention_alert: status_tier !== 'GREEN' || conflicts.length > 0,
    runner: {
      weekly: runner.weekly_km === null ? null : both(runner.weekly_km, runner.unit),
      body_weight_band: runner.body_weight_band,
      heavy_heel_strike: runner.heavy_heel_strike,
      primary_surface: runner.primary_surface,
      new_soreness: runner.new_soreness,
    },
  };
}

/** The machine-readable payload from the original RunMatch spec (json output mode). */
export function toSpecJson(result, picks, advice) {
  const p = result.shoes.find((s) => s.id === result.primary_id);
  return {
    status_tier: result.status_tier,
    clinical_override: result.clinical_override,
    is_estimate: p.is_estimate,
    unit: result.unit,
    current_shoe: p.model,
    logged_distance: p.logged.value,
    adjusted_max_distance: p.lifespan.adjusted_max.value,
    wear_pct: p.wear_pct,
    remaining_distance: p.remaining.value,
    weeks_remaining: p.weeks_remaining,
    projected_replacement_date: p.projected_replacement_date,
    race_break_in_flag: p.race_break_in_flag,
    rotation_conflict_flag: result.rotation_conflict_flag,
    trigger_retention_alert: result.trigger_retention_alert,
    next_checkin_distance: p.next_checkin ? p.next_checkin.value : 0,
    summary_reason: advice?.summary_reason ?? p.status_reasons.join('; '),
    recommended_skus: (picks?.picks ?? []).map((k) => ({
      rank_role: k.role,
      sku: k.shoe.sku,
      model: `${k.shoe.brand} ${k.shoe.model}`,
      price: k.shoe.price,
      currency: k.shoe.currency,
      fit_rationale: advice?.pick_reasons?.find((r) => r.sku === k.shoe.sku)?.why_it_fits ?? k.reasons.join('; '),
      affiliate_url: k.shoe.affiliate_url,
    })),
    fallback_url: 'https://gearuptofit.com/shoe-finder/',
    disclosure_required: (picks?.picks ?? []).length > 0,
    clarifying_question: advice?.clarifying_question ?? '',
  };
}
