// Deterministic Top-3 picks from the verified catalog. The model never chooses shoes or
// links: it only explains the picks made here.
import { wearClassForCatalogShoe } from './wear-engine.js';

export const USE_CASES = ['daily', 'tempo', 'race', 'recovery', 'trail'];
const ROTATION_PARTNER = { daily: 'tempo', tempo: 'daily', race: 'daily', recovery: 'daily', trail: 'daily' };

function fitsUse(shoe, use) {
  if (use === 'recovery') return shoe.category === 'daily' && (shoe.source_category === 'max-cushion' || shoe.cushioning_1_10 >= 8);
  return shoe.category === use;
}

/**
 * @param {Array<object>} catalog  rows from src/catalog.json
 * @param {{use?: string, stability?: 'neutral'|'stability'|null, budget_max?: number|null,
 *          wide?: boolean, current_sku?: string|null, current_date?: string}} needs
 */
export function pickShoes(catalog, needs) {
  const use = USE_CASES.includes(needs.use) ? needs.use : 'daily';
  const stability = needs.stability === 'stability' || needs.stability === 'neutral' ? needs.stability : null;
  const budget = needs.budget_max != null ? Number(needs.budget_max) : null;
  const current = needs.current_sku ? catalog.find((s) => s.sku === needs.current_sku) ?? null : null;
  const today = needs.current_date ?? new Date().toISOString().slice(0, 10);

  const eligible = (s, u) =>
    s.affiliate_url &&
    fitsUse(s, u) &&
    (!stability || s.stability === stability) &&
    (!needs.wide || s.wide_available) &&
    s.sku !== needs.current_sku;

  const score = (s) => {
    let pts = 0;
    const reasons = [];
    if (current) {
      const dropDiff = Math.abs(s.drop_mm - current.drop_mm);
      if (dropDiff <= 2) { pts += 20; reasons.push(`drop within 2 mm of your current shoe (${s.drop_mm} mm)`); }
      else if (dropDiff <= 4) { pts += 10; reasons.push(`drop within 4 mm of your current shoe (${s.drop_mm} mm)`); }
      if (Math.abs(s.weight_g - current.weight_g) <= 20) { pts += 10; reasons.push(`similar weight (${s.weight_g} g)`); }
      if (Math.abs(s.cushioning_1_10 - current.cushioning_1_10) <= 1) { pts += 10; reasons.push('similar cushioning level'); }
      if (s.brand === current.brand) { pts += 5; reasons.push(`same brand as your current shoe (${s.brand})`); }
      if (s.model.split(' ')[0] === current.model.split(' ')[0] && s.brand === current.brand) { pts += 10; reasons.push(`newer or sibling version of the ${current.model}`); }
    }
    pts += Math.min(9, Math.max(0, ((Number(s.version) || 2023) - 2023) * 3));
    if (s.last_verified_date && (Date.parse(today) - Date.parse(s.last_verified_date)) / 86_400_000 <= 180) pts += 5;
    if (stability === 'stability') reasons.push('stability support');
    if (needs.wide) reasons.push('wide sizes available');
    return { pts, reasons };
  };

  const ranked = (u) =>
    catalog
      .filter((s) => eligible(s, u) && (budget == null || s.price <= budget))
      .map((s) => ({ shoe: s, ...score(s) }))
      .sort((a, b) => b.pts - a.pts || a.shoe.price - b.shoe.price || a.shoe.sku.localeCompare(b.shoe.sku));

  const main = ranked(use);
  const inBudget = (r) => budget == null || r.shoe.price <= budget;
  const picks = [];
  const taken = new Set();
  const take = (role, r) => {
    if (!r) return;
    taken.add(r.shoe.sku);
    picks.push({ role, shoe: r.shoe, score: r.pts, reasons: r.reasons, wear_class: wearClassForCatalogShoe(r.shoe) });
  };

  take('best_match', main.find(inBudget));
  take('best_value', main.filter((r) => inBudget(r) && !taken.has(r.shoe.sku)).sort((a, b) => a.shoe.price - b.shoe.price || b.pts - a.pts)[0]);
  const partnerUse = ROTATION_PARTNER[use];
  if (picks.length) take('best_rotation', ranked(partnerUse).find((r) => inBudget(r) && !taken.has(r.shoe.sku)));

  let budget_note = null;
  if (budget != null && !picks.some((p) => p.role === 'best_match')) {
    const cheapest = [...main].sort((a, b) => a.shoe.price - b.shoe.price)[0];
    budget_note = cheapest
      ? { budget_max: budget, cheapest_price: cheapest.shoe.price, cheapest_model: `${cheapest.shoe.brand} ${cheapest.shoe.model}` }
      : { budget_max: budget, cheapest_price: null, cheapest_model: null };
  }

  return { use, rotation_use: partnerUse, stability, budget_max: budget, wide: Boolean(needs.wide), picks, budget_note, candidates: main.length };
}
