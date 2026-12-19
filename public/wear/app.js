// RunMatch wear check page. Every value is rendered with textContent; links are only the
// verified catalog URLs the API returns.
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const form = $('#check');
const shoesBox = $('#shoes');
const out = $('#out');
const STORE = 'runmatch-wear-v1';
const MAX_SHOES = 4;
let catalog = [];

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
  return el;
}

const unit = () => form.elements.unit.value;
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ---------- shoe rows ----------
function addShoe(data = {}) {
  if ($$('.shoe', shoesBox).length >= MAX_SHOES) return;
  const row = $('#shoe-row').content.firstElementChild.cloneNode(true);
  const model = $('.f-model', row);
  model.value = data.model ?? '';
  row.dataset.sku = data.sku ?? '';
  $('.f-class', row).value = data.wear_class ?? 'eva_daily';
  $('.f-logged', row).value = data.logged_distance ?? '';
  $('.f-bought', row).value = data.purchase_date ?? '';
  $('.f-bought', row).max = today();
  $('.f-runs', row).value = data.runs_per_week ?? '';
  for (const cb of $$('.signs input', row)) cb.checked = (data.wear_signs ?? []).includes(cb.value);
  if (data.wear_signs?.length) $('.signs', row).open = true;
  model.addEventListener('input', () => matchRow(row));
  $('.remove', row).addEventListener('click', () => {
    row.remove();
    renumber();
  });
  shoesBox.append(row);
  renumber();
  setUnitLabels();
}

// Link a typed model to the catalog: its sku (for picks) and its shoe type.
function matchRow(row) {
  const name = $('.f-model', row).value.trim().toLowerCase();
  const hit = catalog.find((c) => c.label.toLowerCase() === name);
  row.dataset.sku = hit ? hit.sku : '';
  if (hit) $('.f-class', row).value = hit.wear_class;
}

function renumber() {
  const rows = $$('.shoe', shoesBox);
  rows.forEach((r, i) => {
    $('.shoe-title', r).textContent = rows.length > 1 ? `Shoe ${i + 1}` : 'Your shoe';
    $('.remove', r).hidden = rows.length === 1;
    $('.rot', r).hidden = rows.length === 1;
  });
  $('#add-shoe').hidden = rows.length >= MAX_SHOES;
}

function setUnitLabels() {
  for (const el of $$('.u')) el.textContent = unit() === 'mi' ? 'mi' : 'km';
}

// ---------- state ----------
function readForm() {
  const f = form.elements;
  const n = (v) => (v === '' ? null : Number(v));
  const shoes = $$('.shoe', shoesBox).map((r, i) => ({
    id: `shoe-${i + 1}`,
    model: $('.f-model', r).value.trim(),
    sku: r.dataset.sku || null,
    wear_class: $('.f-class', r).value,
    logged_distance: n($('.f-logged', r).value),
    purchase_date: $('.f-bought', r).value || null,
    runs_per_week: n($('.f-runs', r).value),
    wear_linked_discomfort: $('.linked', r).checked,
    wear_signs: $$('.signs input:checked', r).map((c) => c.value),
  }));
  return {
    unit: unit(),
    current_date: today(),
    weekly_distance: n(f.weekly_distance.value),
    runs_per_week: n(f.runs_per_week.value),
    primary_surface: f.primary_surface.value,
    body_weight_band: f.body_weight_band.value,
    heavy_heel_strike: f.heavy_heel_strike.checked,
    new_soreness: f.new_soreness.checked,
    clinical_symptoms: f.clinical_symptoms.checked,
    upcoming_race: f.race_date.value ? { name: f.race_name.value.trim(), date: f.race_date.value } : null,
    shoes,
    preferences: {
      use: f.use.value,
      stability: f.stability.value || null,
      budget_max: n(f.budget_max.value),
      wide: f.wide.checked,
      want_picks: f.want_picks.checked,
    },
  };
}

function restore() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORE));
  } catch {}
  if (!saved) return addShoe();
  const f = form.elements;
  f.unit.value = saved.unit ?? 'km';
  for (const k of ['weekly_distance', 'runs_per_week', 'primary_surface', 'body_weight_band']) if (saved[k] !== null && saved[k] !== undefined) f[k].value = saved[k];
  f.heavy_heel_strike.checked = !!saved.heavy_heel_strike;
  if (saved.upcoming_race) {
    f.race_name.value = saved.upcoming_race.name ?? '';
    f.race_date.value = saved.upcoming_race.date ?? '';
  }
  const p = saved.preferences ?? {};
  f.use.value = p.use ?? 'daily';
  f.stability.value = p.stability ?? '';
  f.budget_max.value = p.budget_max ?? '';
  f.wide.checked = !!p.wide;
  (saved.shoes?.length ? saved.shoes : [{}]).forEach(addShoe);
}

function save(state) {
  // Remember shoes and preferences for the next check; not symptoms.
  const { new_soreness, clinical_symptoms, ...keep } = state;
    keep.shoes = state.shoes.map(({wear_linked_discomfort, ...shoe}) => shoe);
  try {
    localStorage.setItem(STORE, JSON.stringify(keep));
  } catch {}
}

// ---------- validation ----------
function check(state) {
  if (!state.shoes.length) return 'Add at least one shoe.';
  for (const [i, s] of state.shoes.entries()) {
    const name = s.model || `Shoe ${i + 1}`;
    if (!s.model) return `Give a model name for shoe ${i + 1}.`;
    if (s.logged_distance === null && !s.purchase_date) return `${name}: enter the distance so far, or the purchase date.`;
    if (s.logged_distance === null && state.weekly_distance === null) return `${name}: to estimate distance from the purchase date, enter your weekly distance too.`;
  }
  return null;
}

// ---------- results ----------
const TIER = {
  GREEN: { icon: '🟢', text: 'Keep running' },
  AMBER: { icon: '🟡', text: 'Plan a replacement' },
  RED: { icon: '🔴', text: 'Replace now' },
};
const ROLE = { best_match: 'Best match', best_value: 'Best value', best_rotation: 'Rotation partner' };
const SAFE_BUY = /^https:\/\/www\.amazon\.com\/dp\/[A-Z0-9]{10}\/\?tag=[\w-]+$/;
const SAFE_REVIEW = /^https:\/\/gearuptofit\.com\//;

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function stat(label, value, sub) {
  return h('div', { class: 'stat' }, h('span', { class: 'stat-label' }, label), h('span', { class: 'stat-value' }, value), sub ? h('span', { class: 'stat-sub' }, sub) : null);
}

function render(data) {
  const { result, advice, picks } = data;
  const u = result.unit;
  const p = result.shoes.find((s) => s.id === result.primary_id);
  const t = result.clinical_override ? { icon:'⚠', text:'Pause training' } : TIER[result.status_tier];
  const est = p.distance_estimated ? ' (est.)' : '';
  const estTime = p.is_estimate ? ' (est.)' : '';
  const other = u === 'km' ? 'mi' : 'km';

  out.replaceChildren(...[
    h('div', { class: `badge tier-${result.status_tier}` },
      h('span', { class: 'tier' }, `${t.icon} ${result.status_tier}`),
      h('span', {}, `${t.text} · ${p.model}`),
      result.clinical_override ? h('span', { class: 'clin' }, '⚠️ See a clinician') : null),
    h('div', { class: 'stats' },
      stat('Wear', `${p.wear_pct}%${est}`, `${p.logged.value} of ${p.lifespan.adjusted_max.value} ${u}`),
      stat('Left', `${p.remaining.value} ${u}`, `${p.remaining[other]} ${other}`),
      stat('Replace around', fmtDate(p.projected_replacement_date), p.weeks_remaining === null ? 'add weekly distance' : `≈ ${p.weeks_remaining} weeks${estTime}`),
      stat('Next check', p.next_checkin ? `${p.next_checkin.value} ${u}` : 'Now', p.next_checkin ? `at ${p.next_checkin.at_pct}% wear` : 'retire from key runs')),
    h('p', { class: 'summary' }, advice.summary_reason),
    advice.clinical_note ? h('p', { class: 'clinical', role: 'note' }, advice.clinical_note) : null,
    h('ul', { class: 'bullets' }, advice.diagnostic_bullets.map((b) => h('li', {}, b))),
    result.shoes.length > 1 ? rotationTable(result) : null,
    picks?.picks?.length ? renderPicks(picks, advice, data.disclosure) : null,
    picks?.budget_note && !picks.picks.some((k) => k.role === 'best_match')
      ? h('p', { class: 'note' }, `Nothing in our catalog fits ${picks.budget_note.budget_max} USD for this use${picks.budget_note.cheapest_price ? `; the lowest list price is ${picks.budget_note.cheapest_price} USD (${picks.budget_note.cheapest_model})` : ''}.`)
      : null,
    h('div', { class: 'next' },
      h('h3', {}, 'Next step'),
      h('p', {}, advice.next_milestone),
      advice.clarifying_question ? h('p', { class: 'q' }, advice.clarifying_question) : null,
      h('p', { class: 'more' },
        h('a', { href: data.links.shoe_finder }, 'Run the full RunMatch Shoe Finder'),
        ' · ',
        h('a', { href: data.links.fitness_plan }, 'Get an 8-week training plan'))),
    data.fallback && h('p', {class:'note'}, data.fallback),
    howCalculated(p, u),
  ].filter(Boolean));
  for (const img of out.querySelectorAll('.product')) img.addEventListener('error', () => img.remove(), {once:true});
  out.hidden = false;
  out.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function rotationTable(result) {
  const u = result.unit;
  return h('table', { class: 'rot-table' },
    h('caption', {}, result.rotation_conflict_flag ? 'Your rotation · two shoes wear out close together: stagger the replacements' : 'Your rotation'),
    h('thead', {}, h('tr', {}, ['Shoe', 'Status', 'Wear', 'Left', 'Replace around'].map((c) => h('th', { scope: 'col' }, c)))),
    h('tbody', {}, result.shoes.map((s) => h('tr', {},
      h('th', { scope: 'row' }, s.model),
      h('td', {}, `${TIER[s.status_tier].icon} ${s.status_tier}`),
      h('td', {}, `${s.wear_pct}%`),
      h('td', {}, `${s.remaining.value} ${u}`),
      h('td', {}, fmtDate(s.projected_replacement_date))))));
}

function renderPicks(picks, advice, disclosure) {
  const why = new Map(advice.pick_reasons.map((r) => [r.sku, r.why_it_fits]));
  return h('section', { class: 'picks' },
    h('h2', {}, 'Top picks for your next pair'),
    h('div', { class: 'cards' }, picks.picks.map((k) => {
      const s = k.shoe;
      const specs = [
        s.midsole_foam,
        `${s.drop_mm} mm drop`,
        s.stack_heel_mm ? `${s.stack_heel_mm}/${s.stack_forefoot_mm} mm stack` : null,
        `${s.weight_g} g`,
        s.plated ? 'plated' : null,
        s.stability === 'stability' ? 'stability' : 'neutral',
        s.wide_available ? 'wide sizes' : null,
      ].filter(Boolean).join(' · ');
      return h('article', { class: 'card' },
        h('span', { class: 'role' }, ROLE[k.role] ?? k.role),
        s.image_url && h('img', {class:'product',src:s.image_url,alt:s.brand+' '+s.model,loading:'lazy',referrerpolicy:'no-referrer'}),
        h('h3', {}, `${s.brand} ${s.model}`),
        h('p', { class: 'specs' }, specs),
        h('p', { class: 'price' }, `List price ${s.price} ${s.currency}`, h('span', { class: 'fine' }, s.last_verified_date ? ` · checked ${fmtDate(s.last_verified_date)}` : ''), h('br'), h('span', { class: 'fine' }, 'Live price and stock on Amazon may differ.')),
        h('p', {}, why.get(s.sku) ?? ''),
        h('p', { class: 'links' },
          SAFE_BUY.test(s.affiliate_url) ? h('a', { class: 'buy', href: s.affiliate_url, target: '_blank', rel: 'sponsored noopener' }, 'Check price on Amazon') : null,
          s.review_url && SAFE_REVIEW.test(s.review_url) ? h('a', { href: s.review_url }, 'Our review') : null));
    })),
    disclosure ? h('p', { class: 'fine disclosure' }, disclosure) : null,
    h('p', { class: 'fine' }, 'Break-in: alternate the new pair with your current one for 2-4 weeks, starting with short easy runs.'));
}

function howCalculated(p, u) {
  const l = p.lifespan;
  return h('details', { class: 'how' },
    h('summary', {}, 'How this was calculated'),
    h('ul', {},
      h('li', {}, `${l.class_label}: typical life ${l.range_km[0]}-${l.range_km[1]} km; starting point ${l.midpoint_km} km.`),
      l.modifiers.length
        ? h('li', {}, `Adjustments: ${l.modifiers.map((m) => `${m.label} (${m.pct > 0 ? '+' : ''}${m.pct}%)`).join('; ')}${l.clamped ? '; result held inside the typical range' : ''}.`)
        : h('li', {}, 'No adjustments: average body load, road surface, no rotation effect.'),
      h('li', {}, `Adjusted lifespan: ${l.adjusted_max.value} ${u} (${l.adjusted_max.km} km / ${l.adjusted_max.mi} mi).`),
      p.weekly ? h('li', {}, `Weekly distance on this shoe: ${p.weekly.value} ${u} (${p.weekly.how}).`) : null,
      h('li', {}, 'Status: green below 70% wear, amber from 70% or with early wear signs or a race close to the replacement date, red from 90% or with visible breakdown.')));
}

// ---------- submit ----------
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#form-error');
  err.hidden = true;
  const state = readForm();
  const problem = check(state);
  if (problem) {
    err.textContent = problem;
    err.hidden = false;
    return;
  }
  save(state);
  $('#go').disabled = true;
  $('#busy').hidden = false;
  try {
    const res = await fetch('../api/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(state) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    render(data);
  } catch (ex) {
    err.textContent = ex.message;
    err.hidden = false;
  } finally {
    $('#go').disabled = false;
    $('#busy').hidden = true;
  }
});

$('#add-shoe').addEventListener('click', () => addShoe());
form.addEventListener('change', (e) => e.target.name === 'unit' && setUnitLabels());
form.elements.race_date.min = today();

fetch('../api/catalog')
  .then((r) => (r.ok ? r.json() : []))
  .then((list) => {
    catalog = list;
    $('#catalog').replaceChildren(...list.map((c) => h('option', { value: c.label })));
    // Models typed (or restored) before the list arrived.
    for (const row of $$('.shoe', shoesBox)) if (!row.dataset.sku && $('.f-model', row).value) matchRow(row);
  })
  .catch(() => {});

restore();
setUnitLabels();
