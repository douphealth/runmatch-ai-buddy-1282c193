// Rule-based explanation of the engine result. No AI model, no API key: every sentence
// is built from the engine's numbers and the picks, following the RunMatch tier rules.

export const DISCLOSURE = 'Note: GearUpToFit may earn a commission on qualifying purchases via these links, at no extra cost to you.';
export const LINKS = {
  shoe_finder: 'https://gearuptofit.com/shoe-finder/',
  fitness_plan: 'https://gearuptofit.com/fitness-plan/',
  hub: 'https://gearuptofit.com/',
};

const KM_PER_MI = 1.609344;
const capitalise = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const otherUnit = (u) => (u === 'km' ? 'mi' : 'km');
const dist = (d, u) => `${d.value} ${u} (${d[otherUnit(u)]} ${otherUnit(u)})`;
const dayMs = 86_400_000;
const minusDays = (iso, days) => new Date(Date.parse(`${iso}T00:00:00Z`) - days * dayMs).toISOString().slice(0, 10);
const fmt = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const rangeText = (l) => `${l.range_km[0]}-${l.range_km[1]} km / ${Math.round(l.range_km[0] / KM_PER_MI)}-${Math.round(l.range_km[1] / KM_PER_MI)} mi`;

const ACTION = {
  GREEN: 'keep running in it',
  AMBER: 'bring in a replacement pair now and alternate runs over 2-4 weeks',
  RED: 'retire it from long runs and key workouts now',
};

function lifespanBullet(p, u) {
  const l = p.lifespan;
  const est = p.distance_estimated ? ' (estimated from purchase date)' : '';
  const mods = l.modifiers.length
    ? `adjusted for ${l.modifiers.map((m) => `${m.label} (${m.pct > 0 ? '+' : ''}${m.pct}%)`).join(', ')}${l.clamped ? ', then held inside the typical range' : ''}`
    : 'with no adjustments (average body load, road surface, no rotation effect)';
  return `${p.model}: ${p.logged.value} ${u} logged${est} of an estimated ${p.lifespan.adjusted_max.value} ${u} lifespan. ${l.class_label}s typically last ${rangeText(l)}; this estimate starts from the ${l.midpoint_km} km midpoint, ${mods}.`;
}

function tierBullet(p) {
  if (p.status_tier === 'GREEN') return 'Check the tread and compare both heels on a flat surface. Distance alone cannot measure cushioning.';
  return p.status_reasons.join('. ') + '. Check grip, heel stability and comfort before your next run.';
}

function situationBullet(p, result, picks) {
  const u = result.unit;
  if (p.race_break_in_flag && result.race) {
    return result.race.name + ' falls within 28 days of the projected replacement date. Test any new pair on easy runs first. Keep a familiar, comfortable pair available for race day.';
  }
  if (result.rotation_conflict_flag) {
    const c = result.rotation_conflicts[0];
    return `${c.shoes[0]} and ${c.shoes[1]} both reach 85% wear within ${c.gap_days} days of each other (${fmt(c.dates_85_pct[0])} and ${fmt(c.dates_85_pct[1])}). Replace one early so you are not breaking in two new pairs at once.`;
  }
  if (result.runner.new_soreness && p.wear_pct < 70 && p.wear_signs.length === 0) {
    return 'Mileage cannot identify the cause of soreness. Review changes in training and seek advice if symptoms persist.';
  }
  if (picks?.budget_note && !picks.picks.some((k) => k.role === 'best_match')) {
    const b = picks.budget_note;
    return b.cheapest_price
      ? `Nothing in our catalog fits a ${b.budget_max} USD budget for this use; the lowest list price is ${b.cheapest_price} USD (${b.cheapest_model}). Waiting for a sale on that model is a fair alternative to stretching the budget.`
      : `Nothing in our catalog fits a ${b.budget_max} USD budget for this use.`;
  }
  if (p.weeks_remaining !== null) {
    const est = p.is_estimate ? ' (estimate)' : '';
    return `At ${p.weekly.value} ${u} a week on this shoe, ${dist(p.remaining, u)} is about ${p.weeks_remaining} weeks: replace around ${fmt(p.projected_replacement_date)}${est}.`;
  }
  return 'Add your weekly distance to get a replacement date.';
}

function nextMilestone(p, u) {
  if (!p.next_checkin) return 'Retire this pair from long runs now, and log your first 3 short easy runs in the new pair before any long or hard session.';
  const c = p.next_checkin;
  if (c.reached) return `You are past ${c.at_pct}% wear: re-check after every 50 ${u} until you replace it.`;
  const weeks = p.weekly?.km > 0 ? Math.max(1, Math.ceil((c.km - p.logged.km) / p.weekly.km)) : null;
  return `Re-check at ${dist(c, u)}, ${c.at_pct}% wear${weeks ? `, in about ${weeks} week${weeks === 1 ? '' : 's'}` : ''}.`;
}

function pickReason(k, picks) {
  const s = k.shoe;
  const specs = [s.midsole_foam, `${s.drop_mm} mm drop`, s.stack_heel_mm ? `${s.stack_heel_mm}/${s.stack_forefoot_mm} mm stack` : null, `${s.weight_g} g`]
    .filter(Boolean).join(', ');
  const matched = k.reasons.length ? ` Matches on: ${k.reasons.join(', ')}.` : '';
  if (k.role === 'best_match') return `Highest-ranked ${picks.use} shoe for your filters (${specs}).${matched}`;
  if (k.role === 'best_value') return `Lowest list price that fits your filters, at ${s.price} ${s.currency} (${specs}).${matched}`;
  return `A ${s.category} shoe to alternate with your main pair; rotating gives each midsole 24-48 h to recover (${specs}).${matched}`;
}

function clarifyingQuestion(p, result, picks) {
  if (p.distance_estimated) return "What distance does Strava's Gear tab or Garmin Connect's Gear tracker show for this shoe?";
  if (p.weekly === null) return 'How far do you run in a typical week?';
  if (picks?.picks?.length && !picks.budget_max) return 'Do you have a budget ceiling for the next pair?';
  if (picks?.picks?.length && !picks.stability) return 'Do you usually run in neutral or stability shoes?';
  return 'Has grip or comfort changed since your last check?';
}

/** Full explanation for the page and for the spec JSON. */
export function buildAdvice(result, picks) {
  const p = result.shoes.find((s) => s.id === result.primary_id);
  const u = result.unit;
  const est = p.distance_estimated ? ' (estimate)' : '';
  return {
    summary_reason: `${p.status_tier}: ${p.model} is ${p.wear_pct}% worn${est} with ${dist(p.remaining, u)} left; ${ACTION[p.status_tier]}.`,
    diagnostic_bullets: [lifespanBullet(p, u), tierBullet(p, result), situationBullet(p, result, picks)],
    pick_reasons: (picks?.picks ?? []).map((k) => ({ sku: k.shoe.sku, why_it_fits: pickReason(k, picks) })),
    next_milestone: nextMilestone(p, u),
    clinical_note: result.clinical_override
      ? 'Shoes do not diagnose or treat injuries. Sharp, worsening or lasting pain, swelling or limping should be checked by a physical therapist or sports-medicine clinician before you keep training. A new pair can change fit and cushioning, nothing more.'
      : '',
    clarifying_question: clarifyingQuestion(p, result, picks),
  };
}
