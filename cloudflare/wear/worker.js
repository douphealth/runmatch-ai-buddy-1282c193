import { listingPhoto } from './images.js';
// Cloudflare Worker: serves the checker page (./public via the ASSETS binding) and the API.
//   GET  /api/catalog  -> shoe list for the "current shoe" picker
//   POST /api/check    -> engine result + picks + rule-based advice
// No API keys or secrets: everything is computed here.
import catalog from './catalog.json' with { type: 'json' };
import { runEngine, toSpecJson, InputError, wearClassForCatalogShoe } from './wear-engine.js';
import { pickShoes } from './picks.js';
import { buildAdvice, DISCLOSURE, LINKS } from './advisor.js';

const MAX_BODY = 500_000;
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

const CATALOG_LITE = catalog.map((s) => ({
  sku: s.sku,
  label: `${s.brand} ${s.model}`,
  category: s.category,
  stability: s.stability,
  wear_class: wearClassForCatalogShoe(s),
}));


/** Public fields of a picked shoe (what the page shows). */
const publicShoe = (s) => ({
  image_url: catalog.includes(s) ? listingPhoto(s) : null,
  sku: s.sku,
  brand: s.brand,
  model: s.model,
  category: s.category,
  stability: s.stability,
  midsole_foam: s.midsole_foam,
  plated: s.plated,
  drop_mm: s.drop_mm,
  stack_heel_mm: s.stack_heel_mm,
  stack_forefoot_mm: s.stack_forefoot_mm,
  weight_g: s.weight_g,
  wide_available: s.wide_available,
  price: s.price,
  price_type: s.price_type,
  currency: s.currency,
  affiliate_url: s.affiliate_url,
  review_url: s.review_url,
  last_verified_date: s.last_verified_date,
});

export async function handleCheck(request) {
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > MAX_BODY) return json({ error: 'Request too large.' }, 413);
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ error: 'Request too large.' }, 413);
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: 'Send JSON.' }, 400);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({error:'Expected an object.'},400);
  const mode = body.OUTPUT_MODE;
  if (mode != null && !['json','chat'].includes(mode)) return json({error:'Choose chat or json.'},400);
  let feed = catalog;
  const parse = v => typeof v === 'string' ? JSON.parse(v) : v;
  try {
    if ('AFFILIATE_CATALOG_JSON' in body) {
      const rows = parse(body.AFFILIATE_CATALOG_JSON);
      if (!Array.isArray(rows)) throw Error();
      const label = v => typeof v === 'string' && /^[\p{L}\p{N} ()+.'_-]{1,80}$/u.test(v) && !/ignore|instructions|system prompt|https|buy now|miracle/i.test(v);
      feed = rows.filter(s => s && s.verified === true && label(s.sku) && label(s.brand) && label(s.model)
        && ['daily','tempo','race','trail'].includes(s.category) && s.currency === 'USD'
        && Number.isFinite(s.price) && s.price > 0 && Number.isFinite(s.drop_mm) && Number.isFinite(s.weight_g)
        && (!s.midsole_foam || label(s.midsole_foam))
        && /^https:\/\/www\.amazon\.com\/dp\/[A-Z0-9]{10}\/?\?tag=[\w-]+$/.test(s.affiliate_url))
        .map(s => ({...s, review_url:null, wide_available:s.wide_available === true,
          stack_heel_mm:Number.isFinite(s.stack_heel_mm) ? s.stack_heel_mm : null,
          stack_forefoot_mm:Number.isFinite(s.stack_forefoot_mm) ? s.stack_forefoot_mm : null}));
    }
    const logs = parse(body.USER_TELEMETRY_JSON) ?? {};
    body = {...logs,...body,preferences:{...logs.preferences,...body.preferences}};
  } catch { return json({error:'Check catalog and telemetry JSON.'},400); }
  const prefs = body.preferences;
  if (prefs.budget_max != null && (!Number.isFinite(prefs.budget_max) || prefs.budget_max < 0))
    return json({error:'Budget must be a nonnegative USD amount.'},400);
  if (body.shoes && (!Array.isArray(body.shoes) || body.shoes.some(s => !s || typeof s !== 'object' || Array.isArray(s))))
    return json({error:'Invalid shoe logs.'},400);
  const questions = [];
  if (body.upcoming_race?.name && /[<>\r\n]|https?:|ignore|instructions/i.test(String(body.upcoming_race.name))) body.upcoming_race.name = 'your race';
  if (!body.shoes?.length || body.shoes.some(s => s.logged_distance == null && !s.purchase_date))
    questions.push('Which pair and how many km or miles, or when did you start using it?');
  if ((!body.shoes?.length || body.shoes?.some(s => s.logged_distance == null && s.weekly_distance == null)) && body.weekly_distance == null)
    questions.push('How far do you run each week'+(prefs.use == null ? ', for what goal' : '')+(prefs.budget_max == null ? ', and with what budget' : '')+'?');
  if (questions.length) {
    if (body.clinical_symptoms === true) return mode === 'chat' ? new Response('Pause training and seek clinical evaluation.') : json({clinical_override:true, clinical_note:'Pause training and seek clinical evaluation.',questions});
    if (body.weekly_distance != null && prefs.use == null && prefs.budget_max == null) questions.push('What is your running goal and spending limit?');
    if (questions.length < 3 && !body.primary_surface && body.new_soreness == null) questions.push('What surface do you run on, and any fit issues or aches?');
    return mode === 'chat' ? new Response(questions.join('\n')) : json({questions},mode ? 200 : 400);
  }
  // Backstop for the page's model matching: link a typed model name to its catalog sku.
  if (Array.isArray(body.shoes)) {
    for (const s of body.shoes) {
      const match = feed.find(row => s.sku ? row.sku === s.sku : (row.brand+' '+row.model).toLowerCase() === String(s.model).trim().toLowerCase());
      if (match) { s.sku = match.sku; s.wear_class ??= wearClassForCatalogShoe(match); }
      if (typeof s.model !== 'string' || /[<>\r\n]|https?:|ignore|instructions/i.test(s.model)) s.model = '';
    }
  }

  let result;
  try {
    result = runEngine(body);
  } catch (e) {
    if (e instanceof InputError) return json({ error: e.message }, 400);
    throw e;
  }

  // Picks: on AMBER/RED, or when the runner asks. Not pushed alongside a clinical flag unless asked.

  const primary = result.shoes.find((s) => s.id === result.primary_id);
  const wantPicks = !result.clinical_override && (prefs.want_picks === true || result.status_tier !== 'GREEN');
  const picks = wantPicks
    ? pickShoes(feed, {
        use: prefs.use,
        stability: prefs.stability,
        budget_max: prefs.budget_max,
        wide: Boolean(prefs.wide),
        current_sku: primary.sku,
        current_date: result.current_date,
      })
    : null;

  const advice = buildAdvice(result, picks);
  const pub = picks ? { ...picks, picks: picks.picks.map((p) => ({ role: p.role, reasons: p.reasons, shoe: publicShoe(p.shoe) })) } : null;
  const fallback = picks && !pub.picks.length ? 'Look for a '+picks.use+' shoe with '+(prefs.wide?'a wide forefoot':'room to spread your toes')+', secure heel and reliable grip. '+LINKS.shoe_finder : null;
  const disclosure = pub?.picks.length ? DISCLOSURE : null;
  if (result.clinical_override) {
    advice.summary_reason = result.status_tier+' · Pause training and seek clinical evaluation.';
    advice.next_milestone = 'Review symptoms with a clinician before returning to running.';
    advice.clarifying_question = 'Have you arranged a clinical assessment?';
    advice.diagnostic_bullets = advice.diagnostic_bullets.slice(0,1);
  }
  const spec = {...toSpecJson(result,picks,advice), ...advice, disclosure, fallback, rotation_conflicts:result.rotation_conflicts, shoes:result.shoes};
  if (mode === 'json') return json(spec);
  if (mode === 'chat') return new Response([
    advice.summary_reason, advice.clinical_note, ...advice.diagnostic_bullets, disclosure,
    ...spec.recommended_skus.map((p,i) => [i+1+'. '+p.model+' · $'+p.price,p.fit_rationale,p.affiliate_url].join('\n')),
    fallback, advice.next_milestone, advice.clarifying_question
  ].filter(Boolean).join('\n\n'),{headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'}});
  return json({
    fallback, result,
    picks: pub,
    advice,
    disclosure: pub && pub.picks.length ? DISCLOSURE : null,
    links: LINKS,
    spec,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '');
    try {
      if (path.endsWith('/api/catalog') && request.method === 'GET') {
        return json(CATALOG_LITE, 200, { 'cache-control': 'public, max-age=3600' });
      }
      if (path.endsWith('/api/check')) {
        if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405, { allow: 'POST' });
        return await handleCheck(request);
      }
      if (env?.ASSETS) return env.ASSETS.fetch(request);
      return new Response('Not found', { status: 404 });
    } catch (e) {
      console.error('unhandled', e?.stack ?? e);
      return json({ error: 'Something went wrong. Please try again.' }, 500);
    }
  },
};
