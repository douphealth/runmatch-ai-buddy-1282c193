import { listingPhoto } from './wear/images.js';
import inventory from "./wear/catalog.json" with { type: "json" };
const findPair = name => inventory.find(row => (row.brand+" "+row.model).toLowerCase() === name.toLowerCase());
import wear from "./wear/worker.js";
/**
 * GearUpToFit RunMatch — Reverse Proxy Worker
 * Routes: gearuptofit.com/shoe-finder, gearuptofit.com/shoe-finder/*
 * Origin: RUNMATCH_ORIGIN binding (plain-text variable), default below.
 *
 * Serves the RunMatch SPA under the /shoe-finder/ path on the WordPress
 * domain so SEO link equity, AI Overview citations, and organic rankings
 * accrue to gearuptofit.com.
 *
 * What this Worker owns (the origin cannot be trusted with these):
 *  1. Path mapping and link rewriting (/shoe-finder prefix).
 *  2. Real HTTP 404s. A single-page-app host answers EVERY unknown URL with 200
 *     and the landing page (a "soft 404"). The build writes route-manifest.json;
 *     URLs that are not real pages are answered here with status 404, the app
 *     shell (so users still see the friendly 404 screen) and `noindex`.
 *     Fail-open: if the manifest cannot be fetched, everything passes through.
 *  3. Robots policy. Any X-Robots-Tag the origin sends is dropped. Cloudflare
 *     Pages adds `X-Robots-Tag: noindex` to *.pages.dev preview/branch
 *     hostnames, and forwarding it would deindex the public site.
 *     Personalised result links (?d=) get `noindex,follow` (they carry the
 *     runner's answers and duplicate the clean result page).
 *  4. Email sign-up (POST /shoe-finder/api/subscribe). Needs the Worker secret
 *     BREVO_API_KEY; without it the endpoint answers 503 and the forms say so.
 *     Every sign-up gets an email built here (no Brevo template): from a results
 *     page, the report (links to the results and the PDF, top 3 with Amazon
 *     links); from any other form, the short running-shoe guide.
 */

const DEFAULT_ORIGIN = "https://runmatch.gearup-flow-master.pages.dev";
const PREFIX = "/shoe-finder";
const MANIFEST_TTL_MS = 10 * 60 * 1000;
// Entry files and HTML are asked for from the origin under a cache key that changes this often.
const FRESH_WINDOW_MS = 60 * 1000;

// Mirrors answersFromSlug() in src/lib/quiz-data.ts.
const PRONATION = new Set(["neutral", "overpronation", "underpronation", "unsure"]);
const DISTANCE = new Set(["5k", "10k", "half-marathon", "marathon", "ultra", "mixed"]);
const TERRAIN = new Set(["road", "trail", "track", "mixed"]);
const FOOT = new Set(["neutral", "flat", "high-arch", "wide"]);

/** True for slugs shaped like {pronation}-{distance}-{terrain}-{foot}. */
export function isValidResultSlug(slug) {
  const tokens = String(slug).toLowerCase().split("-").filter(Boolean);
  if (tokens.length < 4 || !PRONATION.has(tokens[0])) return false;
  let terrainIdx;
  if (FOOT.has(tokens.slice(-2).join("-"))) terrainIdx = tokens.length - 3;
  else if (FOOT.has(tokens[tokens.length - 1])) terrainIdx = tokens.length - 2;
  else return false;
  if (!TERRAIN.has(tokens[terrainIdx])) return false;
  return DISTANCE.has(tokens.slice(1, terrainIdx).join("-"));
}

const ASSET_PREFIXES = ["/wear/", "/assets/", "/images/", "/~"];
const ASSET_FILES = new Set([
  "/index.html",
  "/sw.js",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/robots.txt",
  "/sitemap.xml",
  "/route-manifest.json",
  "/placeholder.svg",
]);

/**
 * Classifies an ORIGIN path (prefix already removed).
 * @returns {"asset" | "page" | "not-found"}
 */
export function classifyPath(path, manifest) {
  if (!manifest) return "page"; // fail-open
  const p = path.length > 1 ? path.replace(/\/+$/, "") : path;
  if (p === "/wear" || p === "/" || p === "") return "page";
  if (ASSET_FILES.has(p) || ASSET_PREFIXES.some((x) => p.startsWith(x))) return "asset";
  if (/\.[a-z0-9]{2,5}$/i.test(p)) return "asset"; // any other file-looking path is passed through

  const seg = p.split("/").filter(Boolean);
  const [root, a, b] = seg;

  if (seg.length === 1 && root === "methodology") return "page";
  if (seg.length === 2 && root === "results") return isValidResultSlug(a) ? "page" : "not-found";
  if (seg.length === 3 && root === "app" && a === "runmatch") return isValidResultSlug(b) ? "page" : "not-found";
  if (seg.length === 2 && root === "shoes") return manifest.shoeIds.includes(a) || a in manifest.shoeAliases ? "page" : "not-found";
  if (seg.length === 2 && root === "compare") {
    if (manifest.comparisonSlugs.includes(a)) return "page";
    const i = a.indexOf("-vs-");
    if (i > 0) {
      const ids = new Set(manifest.shoeIds);
      if (ids.has(a.slice(0, i)) && ids.has(a.slice(i + 4))) return "page";
    }
    return "not-found";
  }
  if (seg.length === 2 && root === "best-running-shoes") return manifest.categorySlugs.includes(a) ? "page" : "not-found";
  if (seg.length === 3 && root === "best-running-shoes" && a === "brand") return manifest.brandSlugs.includes(b) ? "page" : "not-found";
  return "not-found";
}

/** Headers to apply for a response, given the classification and the request URL. */
export function robotsFor(kind, searchParams) {
  if (kind === "not-found") return "noindex, nofollow";
  if (searchParams && searchParams.has("d")) return "noindex, follow";
  return null;
}

/**
 * Cache-Control for ORIGIN paths. The origin's own headers are not trusted: a stale copy of the
 * entry bundle (it has a fixed file name) or of the HTML makes visitors run an old build after a
 * publish, or an old page that points at chunks that no longer exist.
 *  - HTML, the entry bundle/stylesheet, the service-worker retirement script and the web manifest
 *    are revalidated on every load (cheap: the origin answers 304).
 *  - Hashed chunks never change for a given name.
 * Returns null to leave the origin's header alone.
 */
export function cachePolicy(path, contentType) {
  const revalidate = "public, max-age=0, must-revalidate";
  if (path === "/assets/index.js" || path === "/assets/index.css" || path === "/sw.js" || path === "/manifest.webmanifest") return revalidate;
  if (path.startsWith("/assets/chunks/")) return "public, max-age=31536000, immutable";
  if (path.startsWith("/images/")) return "public, max-age=2592000";
  if (String(contentType || "").includes("text/html")) return revalidate;
  return null;
}

const FRESH_FILES = new Set([
  "/index.html",
  "/assets/index.js",
  "/assets/index.css",
  "/sw.js",
  "/manifest.webmanifest",
  "/robots.txt",
  "/sitemap.xml",
]);

/**
 * Query string that gives the origin's mutable files a new cache key every minute.
 * The origin host's CDN keeps a copy of "/" and "/assets/index.js" (fixed names) for a day while it
 * revalidates in the background, and a Worker's request to that host is served from the same cache,
 * so after a publish the public URL kept returning the previous build (HTML and bundle) for hours.
 * A purge on this zone cannot reach that copy. Hashed chunks, images and other files are left alone.
 * @returns {string} "_rm=<n>" or "" when the path is not one of the mutable files.
 */
export function freshnessParam(path, nowMs) {
  const p = path.length > 1 ? path.replace(/\/+$/, "") : path;
  const mutable = p === "/" || FRESH_FILES.has(p) || !/\.[a-z0-9]{2,5}$/i.test(p);
  return mutable ? `_rm=${Math.floor(nowMs / FRESH_WINDOW_MS)}` : "";
}

/**
 * Builds published before the Vite setting "experimental.renderBuiltUrl" (see vite.config.ts) write lazy-chunk
 * preload URLs as root-absolute paths: the entry bundle contains `function(e){return"/"+e}`. Under /shoe-finder/
 * that asks WordPress for /assets/chunks/... (404), and the stylesheet preload failure rejects the dynamic import,
 * which is how the PDF download (a lazy chunk) failed. This puts the public prefix in front of those paths.
 * It only acts on exactly one match, so a build that already uses relative URLs passes through untouched.
 */
// gearuptofit.com's Amazon tracking ID (Amazon-Affiliates/sites.yaml). The source uses it since
// 18 Dec 2026; this rewrite (first made as a dashboard edit) keeps older published builds and
// cached copies of the entry bundle on the right tag too.
const AMAZON_TAG = "papalex-gutf-20";
export function fixAffiliateTag(js) {
  return js.replace(/papalex-20(?![0-9])/g, AMAZON_TAG);
}

export function patchEntryBundle(js) {
  const re = /function\((\w+)\)\{return"\/"\+\1\}/g;
  const hits = js.match(re);
  if (!hits || hits.length !== 1) return js;
  return js.replace(re, (_m, arg) => `function(${arg}){return"${PREFIX}/"+${arg}}`);
}

class AttrRewriter {
  constructor(attr) {
    this.attr = attr;
  }
  element(el) {
    const v = el.getAttribute(this.attr);
    if (!v) return;
    if (
      v.startsWith("/") &&
      !v.startsWith("//") &&
      !v.startsWith(PREFIX + "/") &&
      v !== PREFIX
    ) {
      el.setAttribute(this.attr, PREFIX + v);
    }
  }
}

class SrcsetRewriter {
  element(el) {
    const v = el.getAttribute("srcset");
    if (!v) return;
    const out = v
      .split(",")
      .map((part) => {
        const t = part.trim();
        if (!t) return t;
        const [url, ...rest] = t.split(/\s+/);
        if (
          url.startsWith("/") &&
          !url.startsWith("//") &&
          !url.startsWith(PREFIX + "/")
        ) {
          return [PREFIX + url, ...rest].join(" ");
        }
        return t;
      })
      .join(", ");
    el.setAttribute("srcset", out);
  }
}

class RemoveElement {
  element(el) {
    el.remove();
  }
}

class HeadInjector {
  element(el) {
    el.prepend(`<base href="${PREFIX}/">`, { html: true });
  }
}

// Per-isolate manifest cache, keyed by origin so a copy fetched from one origin is never
// applied to another (a stale manifest would wrongly 404 real pages).
let manifestCache = { origin: "", at: 0, value: null };
// Why the last manifest lookup ended the way it did; sent as the x-runmatch-manifest header so it can be checked with curl.
let manifestState = "none";

async function loadManifest(origin, assets) {
  const same = manifestCache.origin === origin;
  if (same && manifestCache.value && Date.now() - manifestCache.at < MANIFEST_TTL_MS) {
    manifestState = "cached";
    return manifestCache.value;
  }
  const lastGood = same ? manifestCache.value : null;
  try {
    // The query string changes every MANIFEST_TTL_MS. Without it a 404 that the origin's CDN cached before the
    // manifest existed (for example from an earlier deployment) would keep being served to this lookup.
    const bucket = Math.floor(Date.now() / MANIFEST_TTL_MS);
    const res = assets ? await assets.fetch(origin + "/route-manifest.json") : await fetch(`${origin}/route-manifest.json?t=${bucket}`, { headers: { accept: "application/json" } });
    if (!res.ok) {
      manifestState = `http-${res.status}`;
      return lastGood; // keep the last good copy for this origin, else null (fail-open)
    }
    const json = await res.json();
    if (!json || !Array.isArray(json.shoeIds)) {
      manifestState = "invalid";
      return lastGood;
    }
    manifestCache = { origin, at: Date.now(), value: json };
    manifestState = "fresh";
    return json;
  } catch (e) {
    manifestState = `error-${String((e && e.message) || e).slice(0, 40)}`;
    return lastGood;
  }
}

// ---------------------------------------------------------------------------
// Email sign-up: POST /shoe-finder/api/subscribe
// Replaces the legacy "brevo-subscribe" function. The Brevo key is the Worker
// secret BREVO_API_KEY and never reaches the browser.
// ---------------------------------------------------------------------------
const SUBSCRIBE_PATH = "/api/subscribe";
// Form source -> Brevo list id (lists in the GearUpToFit Brevo account).
const LIST_BY_SOURCE = { quiz_gate: 3, exit_popup: 4, inline_hero: 3, footer: 5, blog_inline: 5 };
const SHOE_CATEGORIES = new Set(["daily", "speed", "long_run", "trail", "stability", "max_cushion"]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BODY_BYTES = 8192;
// Public address of the quiz: links in the report email always point here, never at a host
// taken from the request.
const PUBLIC_BASE = "https://gearuptofit.com/shoe-finder";
const SIGNUP_WINDOW_MS = 10 * 60 * 1000;
const SIGNUP_MAX_PER_IP = 5;
// Per-isolate and best effort: it slows a script hammering the form, it is not a hard quota.
const signupHits = new Map();

/** The Origin header value to echo back if this page may call the endpoint, else "". */
export function allowedOrigin(origin) {
  if (!origin) return "";
  try {
    const u = new URL(origin);
    if (u.protocol !== "https:") return "";
    const h = u.hostname;
    const ok = h === "gearuptofit.com" || h === "www.gearuptofit.com" || h === "runmatch.gearup-flow-master.pages.dev";
    return ok ? u.origin : "";
  } catch {
    return "";
  }
}

export function signupRateLimited(ip, now) {
  if (signupHits.size > 10000) signupHits.clear();
  const recent = (signupHits.get(ip) || []).filter((t) => now - t < SIGNUP_WINDOW_MS);
  if (recent.length >= SIGNUP_MAX_PER_IP) {
    signupHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  signupHits.set(ip, recent);
  return false;
}

const clip = (v, n) => String(v ?? "").trim().slice(0, n);

// The report email is built here from checked pieces only, so the form cannot be used to send
// someone else arbitrary text or links from info@gearuptofit.com: a name is letters only, a shoe
// name has no dots, slashes or colons (so no web address fits), the results link must be one of
// our result pages, and an Amazon link is rebuilt from its ASIN with our tag.
const RESULT_PATH_RE = /^\/results\/[a-z0-9-]{2,100}(?:\?d=[A-Za-z0-9%+=_-]{1,2000})?$/;
const SHOE_NAME_RE = /^[\p{L}\p{N} '’+()&-]{2,60}$/u;
const FIRST_NAME_RE = /^[\p{L}][\p{L} '’-]{0,39}$/u;
const ASIN_IN_URL_RE = /^https:\/\/www\.amazon\.com\/dp\/([A-Z0-9]{10})(?:[/?]|$)/;

export function safeShoeName(v) {
  const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  return SHOE_NAME_RE.test(s) ? s : "";
}

/** Checks the optional `report` part of a sign-up. Returns null when absent or unusable. */
export function buildReport(raw) {
  if (!raw || typeof raw !== "object") return null;
  const path = typeof raw.path === "string" ? raw.path.trim() : "";
  if (!RESULT_PATH_RE.test(path)) return null;
  const resultUrl = PUBLIC_BASE + path;
  const pdfUrl = resultUrl + (path.includes("?") ? "&" : "?") + "pdf=1";
  const picks = (Array.isArray(raw.picks) ? raw.picks : [])
    .slice(0, 3)
    .map((p) => {
      const name = safeShoeName(p && p.name);
      if (!name) return null;
      const m = typeof (p && p.url) === "string" ? p.url.match(ASIN_IN_URL_RE) : null;
      const item = findPair(name);
      return { name, url: m && item?.affiliate_url.includes("/dp/"+m[1]+"/") ? `https://www.amazon.com/dp/${m[1]}?tag=${AMAZON_TAG}` : "" };
    })
    .filter(Boolean);
  return { resultUrl, pdfUrl, picks };
}

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

/** Subject, HTML and plain text of the "your RunMatch report" email. */
export function reportEmail(c) {
  const r = c.report;
  const top = r.picks[0] ? r.picks[0].name : c.primaryShoe;
  const hi = c.firstName ? `Hi ${c.firstName},` : "Hi,";
  const subject = top ? `Your RunMatch report: ${top} is your top match` : "Your RunMatch running shoe report";
  const weekly = c.attributes?.WEEKLY_MILEAGE;
  const plan = weekly > 0 ? "At "+weekly+" km per week, a pair used for every run will log about "+(4*weekly)+" km in four weeks. Log each pair separately if you rotate." : "Record your first run in each pair and check the tread every four weeks.";
  const anyAmazon = r.picks.some((p) => p.url);
  const btn = (href, label, bg) =>
    `<a href="${esc(href)}" style="display:inline-block;background:${bg};color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:8px;font-size:15px">${esc(label)}</a>`;
  const pickRows = r.picks.map((p,i) => {
    const shoe = findPair(p.name);
    const photo = p.url && listingPhoto(shoe);
    const picture = photo ? '<img width="112" style="display:block;width:100%;max-width:112px;height:auto" alt="'+esc(p.name)+'" src="'+esc(photo)+'">' : '';
    const details = shoe ? [shoe.drop_mm != null && shoe.drop_mm+' mm drop',shoe.weight_g && shoe.weight_g+' g',shoe.wide_available && 'Wide option'].filter(Boolean).join(' &middot; ') : '';
    return '<tr><td width="30%" style="padding:14px 8px 14px 0;border-bottom:1px solid #d6e3e5">'+picture+'</td>'+
      '<td style="padding:16px 0 16px 10px;border-bottom:1px solid #d6e3e5;color:#0c1f31;line-height:1.55">'+
      '<strong style="font-size:11px;color:#00645c;letter-spacing:1px">'+(i===0?'01 / TOP MATCH':'0'+(i+1)+' / ALTERNATIVE')+'</strong><br>'+
      '<strong style="font-size:17px">'+esc(p.name)+'</strong><br><span style="font-size:13px;color:#495367">'+details+'</span>'+
      (p.url ? '<br><a style="color:#00645c;font-size:14px;font-weight:bold" href="'+esc(p.url)+'">Check sizes on Amazon &rarr;</a>' : '')+'</td></tr>';
  }).join('');
  const html = `<!DOCTYPE html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;padding:28px">
<tr><td style="background:#122039;color:#fff;border-left:6px solid #84f7d0;padding:18px;font-size:12px;font-weight:bold;letter-spacing:2px">GEARUPTOFIT · RUNMATCH AI</td></tr>
<tr><td style="padding-top:14px;font-size:22px;font-weight:bold;color:#111111">Your personal shoe guide</td></tr>
<tr><td style="padding-top:12px;font-size:15px;line-height:1.55;color:#333333">${esc(hi)} here are your RunMatch results${top ? `. Your top match is <strong>${esc(top)}</strong>` : ""}.</td></tr>
<tr><td style="padding:18px 0"><div style="background:#eff8f6;padding:16px;border-radius:10px;font-size:15px;line-height:1.55;color:#123b39"><strong>YOUR NEXT FOUR WEEKS</strong><br>${esc(plan)}<br><a style="color:#115e59" href="${PUBLIC_BASE}/wear/">Check remaining mileage</a></div></td></tr>
  ${anyAmazon ? '<tr><td style="font-size:13px;color:#495367">As an Amazon Associate, GearUpToFit earns a commission on qualifying purchases at no extra cost to you. Confirm your size, price and return terms before ordering.</td></tr>' : ""}
  ${pickRows ? `<tr><td style="padding-top:16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${pickRows}</table></td></tr>` : ""}
<tr><td style="padding-top:22px">${btn(r.pdfUrl, "Download my shoe guide", "#00645c")}</td></tr>
<tr><td style="padding-top:10px;font-size:13px;line-height:1.5;color:#555555">Compare your shortlist, test the fit and track your first runs in the printable log. Or <a href="${esc(r.resultUrl)}" style="color:#00645c">open your full results</a>.</td></tr>
<tr><td style="padding-top:22px;font-size:14px;line-height:1.55;color:#333333"><strong>Before you buy:</strong> try shoes on late in the day, leave a thumb's width at the toe, and give a new pair 2 to 3 easy runs before a long run or workout.</td></tr>
<tr><td style="padding-top:22px;font-size:12px;line-height:1.5;color:#888888">You got this email because you asked for your RunMatch report at <a href="${PUBLIC_BASE}/" style="color:#888888">gearuptofit.com/shoe-finder</a>.${anyAmazon ? " GearUpToFit may earn a commission on qualifying purchases via the Amazon links, at no extra cost to you." : ""}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    hi,
    "",
    `Here are your RunMatch results${top ? `. Your top match is ${top}` : ""}.`,
    "",
    plan, PUBLIC_BASE+"/wear/",
    anyAmazon ? "Amazon links may earn us a commission at no extra cost to you." : "",
    ...r.picks.map((p, i) => `${i + 1}. ${p.name}${p.url ? ` - ${p.url}` : ""}`),
    "",
    `Download your PDF report: ${r.pdfUrl}`,
    `Your full results: ${r.resultUrl}`,
    "",
    "Before you buy: try shoes on late in the day, leave a thumb's width at the toe, and give a new pair 2 to 3 easy runs before a long run or workout.",
    "",
    `You got this email because you asked for your RunMatch report at ${PUBLIC_BASE}/.`,
    anyAmazon ? "GearUpToFit may earn a commission on qualifying purchases via the Amazon links, at no extra cost to you." : "",
  ].join("\n");
  return { subject, html, text };
}

/** The short running-shoe guide, for sign-ups that are not from a results page. */
export function guideEmail(c) {
  const hi = c.firstName ? `Hi ${c.firstName},` : "Hi,";
  const quiz = `${PUBLIC_BASE}/`;
  const tips = [
    ["Pick by job, not by hype", "Daily trainers do most of the miles. Tempo and race shoes are lighter and wear out sooner. Trail shoes need lugs for grip. If you run 3 or more times a week, a second pair for a different job pays off."],
    ["Fit beats features", "Try shoes on late in the day, with your running socks. Leave about a thumb's width at the toe, check that the heel does not slip, and make sure the widest part of your foot is not squeezed."],
    ["Rotate two pairs", "Alternating pairs gives each midsole time to recover between runs and lets you match the shoe to the session."],
    ["Know when to replace", "Most daily trainers last about 500 to 800 km (300 to 500 miles). A flat, dead feel, deep midsole creases, bald outsole patches or new aches after runs mean it is time."],
  ];
  const subject = "Your free running-shoe guide from GearUpToFit";
  const html = `<!DOCTYPE html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;padding:28px">
<tr><td style="background:#122039;color:#fff;border-left:6px solid #84f7d0;padding:18px;font-size:12px;font-weight:bold;letter-spacing:2px">GEARUPTOFIT · RUNMATCH AI</td></tr>
<tr><td style="padding-top:14px;font-size:22px;font-weight:bold;color:#111111">Your running-shoe guide</td></tr>
<tr><td style="padding-top:12px;font-size:15px;line-height:1.55;color:#333333">${esc(hi)} here are the four things that matter most when you choose running shoes.</td></tr>
<tr><td style="padding:16px;background:#eff8f6;color:#123b39;line-height:1.55"><strong>Start with your current shoes</strong><br>Put both heels on a flat surface. Check for a tilt, exposed foam or a collapsed heel. <a style="color:#115e59" href="${PUBLIC_BASE}/wear/">Estimate wear from your log</a>.</td></tr>
  ${tips.map(([h, b], i) => `<tr><td style="padding-top:16px;font-size:15px;line-height:1.55;color:#333333"><strong style="color:#111111">${i + 1}. ${esc(h)}</strong><br>${esc(b)}</td></tr>`).join("")}
<tr><td style="padding-top:22px;font-size:15px;line-height:1.55;color:#333333">Want picks for your own feet, mileage and budget? The RunMatch quiz (9 questions · ~60 seconds) scores 200+ shoes and gives you a free PDF report.</td></tr>
<tr><td style="padding-top:16px"><a href="${quiz}" style="display:inline-block;background:#00645c;color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:8px;font-size:15px">Take the RunMatch quiz</a></td></tr>
<tr><td style="padding-top:22px;font-size:12px;line-height:1.5;color:#888888">You got this email because you asked for the running-shoe guide at gearuptofit.com.</td></tr>
</table></td></tr></table></body></html>`;
  const text = [hi, "", "Check your current pair: "+PUBLIC_BASE+"/wear/", "", "Here are the four things that matter most when you choose running shoes.", "",
    ...tips.flatMap(([h, b], i) => [`${i + 1}. ${h}`, b, ""]),
    "Want picks for your own feet, mileage and budget? The RunMatch quiz (9 questions · ~60 seconds) scores 200+ shoes and gives you a free PDF report:", quiz, "",
    "You got this email because you asked for the running-shoe guide at gearuptofit.com."].join("\n");
  return { subject, html, text };
}

/** Sends a built email. Resolves to true when Brevo accepted it. */
export async function sendEmail(apiKey, c, { subject, html, text }, tag) {
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: "GearUpToFit · RunMatch AI", email: "info@gearuptofit.com" },
        to: [{ email: c.email, name: c.firstName || undefined }],
        subject,
        htmlContent: html,
        textContent: text,
        tags: [tag, `source-${c.source}`],
      }),
    });
    if (!res.ok) console.error("Email send failed", tag, res.status, (await res.text()).slice(0, 300));
    return res.ok;
  } catch (e) {
    console.error("Email send exception", tag, e);
    return false;
  }
}

/** Validates a sign-up body. Returns { error } or the Brevo contact fields. */
export function buildContact(body, nowIso) {
  if (!body || typeof body !== "object") return { error: "Invalid request" };
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return { error: "Invalid email" };
  if (body.consent !== true) return { error: "Consent required" };
  const source = typeof body.source === "string" ? body.source : "";
  if (!Object.prototype.hasOwnProperty.call(LIST_BY_SOURCE, source)) return { error: "Invalid source" };
  const firstName = clip(body.firstName, 100);
  const shoeCategory = SHOE_CATEGORIES.has(body.shoeCategory) ? body.shoeCategory : "";
  const mileage = Number(body.weeklyMileage);
  const weeklyMileage = body.weeklyMileage != null && Number.isFinite(mileage) && mileage >= 0 && mileage <= 1000 ? Math.round(mileage) : null;
  const injuries = Array.isArray(body.injuries) ? body.injuries.slice(0, 20).map((s) => clip(s, 60)).filter(Boolean) : [];
  const utm = body.utm && typeof body.utm === "object" ? body.utm : {};
  return {
    email,
    // Used in emails, so only a plain name; the attribute below keeps what was typed.
    firstName: FIRST_NAME_RE.test(firstName) ? firstName : "",
    source,
    listId: LIST_BY_SOURCE[source],
    primaryShoe: safeShoeName(body.primaryShoe),
    shoeCategory,
    report: buildReport(body.report),
    attributes: {
      FIRSTNAME: firstName,
      SOURCE: source,
      SHOE_CATEGORY: shoeCategory,
      PRIMARY_SHOE: clip(body.primaryShoe, 200),
      WEEKLY_MILEAGE: weeklyMileage,
      INJURY_HISTORY: injuries.join(", ").slice(0, 500),
      UTM_SOURCE: clip(utm.source, 100),
      UTM_MEDIUM: clip(utm.medium, 100),
      UTM_CAMPAIGN: clip(utm.campaign, 100),
      OPT_IN_DATE: nowIso,
    },
  };
}

function signupResponse(status, body, allow) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-robots-tag": "noindex",
  };
  if (allow) {
    headers["access-control-allow-origin"] = allow;
    headers["vary"] = "Origin";
  }
  return new Response(body == null ? null : JSON.stringify(body), { status, headers });
}

export async function handleSubscribe(request, env, ctx, now = Date.now()) {
  const originHeader = request.headers.get("origin");
  const allow = allowedOrigin(originHeader);

  if (request.method === "OPTIONS") {
    const headers = allow
      ? {
          "access-control-allow-origin": allow,
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "content-type",
          "access-control-max-age": "86400",
          vary: "Origin",
        }
      : {};
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== "POST") return signupResponse(405, { error: "Method not allowed" }, allow);
  // Browsers always send Origin with a fetch POST; anything else, or another site, is refused.
  if (!allow) return signupResponse(403, { error: "Forbidden" }, "");

  const apiKey = env && env.BREVO_API_KEY;
  if (!apiKey) return signupResponse(503, { error: "Email service not configured" }, allow);

  if (signupRateLimited(request.headers.get("cf-connecting-ip") || "unknown", now)) {
    return signupResponse(429, { error: "Too many sign-ups. Please try again later." }, allow);
  }

  let raw;
  try {
    raw = await request.text();
  } catch {
    return signupResponse(400, { error: "Invalid request" }, allow);
  }
  if (raw.length > MAX_BODY_BYTES) return signupResponse(413, { error: "Request too large" }, allow);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return signupResponse(400, { error: "Invalid request" }, allow);
  }
  const c = buildContact(body, new Date(now).toISOString());
  if (c.error) return signupResponse(400, { error: c.error }, allow);

  let res;
  try {
    res = await fetch("https://api.brevo.com/v3/contacts", {
      method: "POST",
      headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ email: c.email, attributes: c.attributes, listIds: [c.listId], updateEnabled: true }),
    });
  } catch (e) {
    console.error("Brevo contact exception", e);
    return signupResponse(502, { error: "Subscription failed" }, allow);
  }
  const text = await res.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  if (!res.ok && !(parsed && parsed.code === "duplicate_parameter")) {
    console.error("Brevo contact error", res.status, text.slice(0, 300));
    return signupResponse(502, { error: "Subscription failed" }, allow);
  }

  // Every sign-up asked for something: the report (from a results page) or the guide. It is sent
  // each time (the per-IP limit above caps repeats) and awaited so the page can say it went out.
  if (body.reminderKm === 500 && c.report) {
    // The one-field form links back to the saved shortlist only.
    c.report.picks = c.report.picks.map(p=>({name:p.name,url:''}));
  }
  const emailed = c.report
    ? await sendEmail(apiKey, c, reportEmail(c), "runmatch-report")
    : await sendEmail(apiKey, c, guideEmail(c), "runmatch-guide");
  if (body.reminderKm === 500 && c.report && emailed) {
    let reminderScheduled = false;
    if (env.REMINDERS && c.attributes.WEEKLY_MILEAGE > 0) {
      try {
        const id = env.REMINDERS.idFromName(c.email);
        await env.REMINDERS.get(id).schedule(c.email,c.attributes.WEEKLY_MILEAGE);
        reminderScheduled = true;
      } catch { console.error('Reminder scheduling failed'); }
    }
    return signupResponse(200,{success:true,emailed,reminderScheduled},allow);
  }
  return signupResponse(200, { success: true, emailed }, allow);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = ((env?.ASSETS && url.origin) || (env && env.RUNMATCH_ORIGIN) || DEFAULT_ORIGIN).replace(/\/$/, "");
    const originHost = new URL(origin).host;

    // Map public path -> origin path
    let path = url.pathname;
    if (path === PREFIX) return Response.redirect(url.origin + PREFIX + "/" + url.search, 308);
    else if (path.startsWith(PREFIX + "/")) path = path.slice(PREFIX.length);
    else if (!env?.ASSETS) path = "/";

    if (path === SUBSCRIBE_PATH) return handleSubscribe(request, env, ctx);

    if (path === "/api/check" || path === "/api/catalog") return wear.fetch(request, {});
    if (path === "/wear") return Response.redirect(url.origin + PREFIX + "/wear/", 308);
    const manifest = request.method === "GET" || request.method === "HEAD" ? await loadManifest(origin, env?.ASSETS) : null;
    const kind = classifyPath(path, manifest);

    // Unknown URL: serve the app shell (friendly 404 screen) with a real 404 status.
    const fetchPath = kind === "not-found" ? "/" : path;
    const search = kind === "not-found" ? "" : url.search;
    const fresh = freshnessParam(fetchPath, Date.now());
    const originUrl = origin + fetchPath + (fresh ? search + (search ? "&" : "?") + fresh : search);

    // Build origin request
    const newHeaders = new Headers(request.headers);
    newHeaders.set("host", originHost);
    newHeaders.delete("cf-connecting-ip");
    newHeaders.delete("cf-ipcountry");
    newHeaders.delete("cf-ray");
    newHeaders.delete("cf-visitor");

    const originReq = new Request(originUrl, {
      method: request.method,
      headers: newHeaders,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
      redirect: "manual",
    });

    let resp = env?.ASSETS ? await env.ASSETS.fetch(originReq) : await fetch(originReq);

    if (env?.ASSETS && resp.status === 404 && kind === "page" && path !== "/wear/") {
      resp = await env.ASSETS.fetch(new Request(url.origin + "/", {method:request.method}));
    }
    // Rewrite redirects back to the public host + prefix
    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get("location");
      if (loc) {
        try {
          const locUrl = new URL(loc, originUrl);
          if (locUrl.host === originHost) {
            locUrl.searchParams.delete("_rm");
            const rewritten = `${url.protocol}//${url.host}${PREFIX}${locUrl.pathname}${locUrl.search}${locUrl.hash}`;
            const h = new Headers(resp.headers);
            h.set("location", rewritten);
            h.delete("x-robots-tag");
            return new Response(resp.body, { status: resp.status, headers: h });
          }
        } catch {
          /* keep original */
        }
      }
    }

    // Robots policy is decided here, never inherited from the origin.
    const headers = new Headers(resp.headers);
    headers.delete("x-robots-tag");
    const robots = robotsFor(kind, url.searchParams);
    if (robots) headers.set("x-robots-tag", robots);
    const status = kind === "not-found" ? 404 : resp.status;
    const ct = resp.headers.get("content-type") || "";
    headers.set("x-runmatch-manifest", manifestState);
    const policy = cachePolicy(path, ct);
    if (policy && resp.status === 200) headers.set("cache-control", policy);
    if (kind === "not-found") headers.set("cache-control", "public, max-age=300");

    // HTML: rewrite absolute paths + inject <base>
    if (ct.includes("text/html") && path !== "/wear/") {
      const rewritten = new HTMLRewriter()
        .on("a", new AttrRewriter("href"))
        .on("link", new AttrRewriter("href"))
        .on("script", new AttrRewriter("src"))
        .on("img", new AttrRewriter("src"))
        .on("img", new SrcsetRewriter())
        .on("source", new AttrRewriter("src"))
        .on("source", new SrcsetRewriter())
        .on("video", new AttrRewriter("src"))
        .on("video", new AttrRewriter("poster"))
        .on("audio", new AttrRewriter("src"))
        .on("iframe", new AttrRewriter("src"))
        .on("form", new AttrRewriter("action"))
        .on("meta[property='og:url']", new AttrRewriter("content"))
        .on("meta[property='og:image']", new AttrRewriter("content"))
        .on("link[rel='canonical']", new AttrRewriter("href"))
        .on("head", new HeadInjector())
        .transform(new Response(resp.body, { status, headers }));
      return rewritten;
    }

    if (path === "/assets/index.js" && status === 200 && ct.includes("javascript")) {
      // The body is read (so decoded) to apply patchEntryBundle; the edge compresses it again for the client.
      const text = await resp.text();
      headers.delete("content-length");
      headers.delete("content-encoding");
      const fixed = fixAffiliateTag(patchEntryBundle(text));
      if (fixed !== text) headers.set("x-runmatch-patched", "preload-prefix");
      return new Response(fixed, { status, headers });
    }

    return new Response(resp.body, { status, headers });
  },
};
