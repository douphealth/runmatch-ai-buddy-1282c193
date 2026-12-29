/**
 * Typed GA4 analytics layer for the Shoe Finder.
 *
 * Why this exists: the app is served from gearuptofit.com/shoe-finder/ but its
 * HTML comes from a separate build, so the GA4/GTM tag on the WordPress site is
 * NOT present here. Earlier versions only pushed to `window.dataLayer`, which
 * nothing was reading — no funnel data was ever recorded. This module loads
 * gtag.js itself (production, gearuptofit.com only) and sends real GA4 events.
 *
 * Funnel (snake_case, GA4 conventions):
 *   quiz_view -> quiz_start -> quiz_step (xN) -> quiz_complete -> result_view
 *     -> email_capture | affiliate_click | pdf_download
 *
 * Privacy rules enforced here (not optional):
 *   - Health answers are never sent, not even whether there were any.
 *   - The `?d=` answers payload is stripped from every page_location.
 *   - Nothing is sent when Global Privacy Control or Do Not Track is on.
 *   - Nothing is sent from previews, pages.dev, localhost or test runs.
 *   - All calls are safe to make anywhere: they never throw.
 */
import { ANALYTICS_HOSTS, GA_MEASUREMENT_ID } from './site-config';
import { whenPageSettles } from './page-timing';

type Primitive = string | number | boolean | null | undefined;
export type AnalyticsParams = Record<string, Primitive | Primitive[]>;
type CleanParams = Record<string, string | number | boolean>;

type GtagFn = (...args: unknown[]) => void;
interface AnalyticsWindow {
  dataLayer?: unknown[];
  gtag?: GtagFn;
  __gutfAnalyticsReady?: boolean;
}

const isBrowser = () => typeof window !== 'undefined' && typeof document !== 'undefined';
const win = () => window as unknown as AnalyticsWindow & Window;

const toSnake = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

/**
 * GA4 limits: names <= 40 chars, values <= 100 chars, <= 25 params. Keys are
 * normalised to snake_case, arrays are comma-joined, empties are dropped.
 */
export function serializeParams(params: AnalyticsParams = {}): CleanParams {
  const out: CleanParams = {};
  for (const [rawKey, rawValue] of Object.entries(params)) {
    if (Object.keys(out).length >= 25) break;
    const key = toSnake(rawKey).slice(0, 40);
    let value: Primitive | Primitive[] = rawValue;
    if (Array.isArray(value)) value = value.filter((v) => v !== undefined && v !== null && v !== '').join(',');
    if (value === undefined || value === null || value === '') continue;
    if (typeof value === 'number') {
      if (Number.isFinite(value)) out[key] = value;
    } else if (typeof value === 'boolean') {
      out[key] = value;
    } else {
      out[key] = String(value).slice(0, 100);
    }
  }
  return out;
}

/** The current URL without the `?d=` payload (it holds the quiz answers). */
export function safePageLocation(href?: string): string {
  try {
    const url = new URL(href ?? window.location.href);
    for(const key of [...url.searchParams.keys()])if(!/^utm_(source|medium|campaign)$/.test(key))url.searchParams.delete(key);
    url.hash='';
    return url.toString();
  } catch {
    return '';
  }
}

const consentKey='shoe-finder.analytics.v1';
export function hasConsent(){
  try{return isBrowser() && localStorage.getItem(consentKey)==='yes'}catch{return false}
}
export function setConsent(allowed:boolean){
  if(!isBrowser())return;
  try {
    localStorage.setItem(consentKey, allowed?'yes':'no');
    Reflect.set(window,'ga-disable-'+GA_MEASUREMENT_ID,!allowed);
    if (!allowed) {
      localStorage.removeItem('shoe-finder.visit');
      win().gtag?.('consent','update',{analytics_storage:'denied'});
    } else {
      initAnalytics();
      if(win().__gutfAnalyticsReady)win().gtag?.('consent','update',{analytics_storage:'granted'});
    }
  } catch { /* blocked storage leaves analytics off */ }
}
function analyticsAllowed(): boolean {
  if (!hasConsent()) return false;
  if (!import.meta.env.PROD) return false;
  if (!ANALYTICS_HOSTS.includes(window.location.hostname)) return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.globalPrivacyControl === true) return false;
  if (nav.doNotTrack === '1') return false;
  return true;
}

/** Loads gtag.js once. Safe to call repeatedly and from anywhere. */
export function initAnalytics(): void {
  if (!analyticsAllowed()) return;
  const w = win();
  if (w.__gutfAnalyticsReady) return;
  w.__gutfAnalyticsReady = true;
  try {
    w.dataLayer = w.dataLayer || [];
    if (!w.gtag) {
      w.gtag = function gtag() {
        // gtag.js only understands the `arguments` object, not an array.
        // eslint-disable-next-line prefer-rest-params
        (w.dataLayer as unknown[]).push(arguments);
      };
    }
    w.gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_personalization:'denied',ad_user_data:'denied'});
    w.gtag('js', new Date());
    // Page views are sent manually (single-page app) with the ?d= payload stripped.
    w.gtag('config', GA_MEASUREMENT_ID, { send_page_view: false, allow_google_signals:false, page_referrer:'', page_location: safePageLocation() });
    // gtag.js is ~300 KB with its linked tags and ~0.8 s of main-thread work on a mid-range phone.
    // Calls above (and every event) are queued in dataLayer, so the script can arrive later without
    // losing them: it loads on the first tap, scroll or key press, or shortly after the page has
    // loaded, whichever comes first. A visitor who leaves within ~2 s of load may not be counted.
    if(localStorage.getItem('shoe-finder.visit') && !sessionStorage.getItem('shoe-finder.this-visit'))send('repeat_visit');
    sessionStorage.setItem('shoe-finder.this-visit','1');
    localStorage.setItem('shoe-finder.visit','1');
    whenPageSettles(() => {
      if(!analyticsAllowed())return;
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
      document.head.appendChild(script);
    });
  } catch {
    /* analytics must never break the app */
  }
}


function send(event: string, params: AnalyticsParams = {}): void {
  if (!analyticsAllowed()) return;
  try {
    const clean = serializeParams(params);
    const w = win();
    // Mirror to dataLayer for any GTM container that may be attached later.
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ event, ...clean, _source: 'runmatch_ai' });
    if (analyticsAllowed() && w.__gutfAnalyticsReady && typeof w.gtag === 'function') {
      w.gtag('event', event, { ...clean, page_location: safePageLocation() });
    }
  } catch {
    /* never let analytics break the app */
  }
}

// ---------------------------------------------------------------------------
// Affiliate click helpers
// ---------------------------------------------------------------------------

export interface AffiliateClickInput {
  /** Shoe id in our database (also used to build `shoe` when not given). */
  shoeId?: string;
  shoe?: string;
  brand?: string;
  model?: string;
  /** Merchant that receives the click. Defaults to 'amazon' (the only one wired today). */
  merchant?: string;
  /** 1-based rank of the link inside its list (primary = 1, rotation slot = 1..3, table row = rank). */
  position?: number;
  /** UI slot, e.g. result_primary_cta, rotation_strategy_card, sticky_top_match. */
  placement?: string;
  [extra: string]: Primitive | Primitive[];
}

export function buildAffiliateClickParams(input: AffiliateClickInput): AnalyticsParams {
  const shoe = input.shoe ?? ([input.brand, input.model].filter(Boolean).join(' ') || undefined);
  return {
    ...input,
    shoe,
    merchant: input.merchant ?? 'amazon',
    position: input.position ?? 1,
    link_type: 'affiliate',
  };
}

// ---------------------------------------------------------------------------
// Funnel events
// ---------------------------------------------------------------------------

export const track = {
  pageView: (path?: string, title?: string) =>
    send('page_view', {
      page_path: path ?? (isBrowser() ? window.location.pathname : undefined),
      page_title: title ?? (isBrowser() ? document.title : undefined),
    }),

  comparison: () => send('comparison_view'),
  quizView: () => send('quiz_view'),
  quizStart: () => send('quiz_start'),

  /** One event per answered step. The health step is counted, but its answer is never passed on. */
  quizStep: (stepIndex: number, stepId: string, value?: string | number | string[]) => {
    const safeValue: Primitive | Primitive[] = stepId === 'injuries' ? undefined : value;
    send('quiz_step', { step_index: stepIndex, step_number: stepIndex + 1, step_id: stepId, value: safeValue });
  },
  /** @deprecated kept for older call sites; emits the same `quiz_step` event. */
  quizStepComplete: (stepIndex: number, stepId: string, value?: string | number | string[]) =>
    track.quizStep(stepIndex, stepId, value),

  quizAbandon: (stepIndex: number, stepId: string) =>
    send('quiz_abandon', { step_index: stepIndex, step_id: stepId }),
  quizComplete: (params: { slug: string; durationMs: number; usedCurrentShoe?: boolean }) =>
    send('quiz_complete', params),

  resultView: (params: {
    slug: string;
    primaryShoe?: string;
    matchPercent?: number;
    category?: string;
    personalized?: boolean;
  }) => send('result_view', params),

  /** Lead capture. `source` is where the form lived (modal, inline card, exit popup). */
  emailCapture: (params: { source: string; shoeCategory?: string; resultSlug?: string; matchPercent?: number; marketingConsent?: boolean }) => {
    send('email_capture', params);
    if (params.marketingConsent) send('marketing_opt_in', params);
  },

  reviewClick: (params: AnalyticsParams) => send('review_click', params),
  affiliateClick: (input: AffiliateClickInput) => send('affiliate_click', buildAffiliateClickParams(input)),
  /** `email`: 'given' (signed up for the tips), 'skipped' (downloaded without an email) or 'returning' (already subscribed). */
  pdfDownload: (params: { slug: string; category?: string; email?: 'given' | 'skipped' | 'returning' }) => send('pdf_download', params),
  ctaClick: (label: string, placement: string) => send('cta_click', { label, placement }),
  /** The email popup opened. 	rigger is mouseleave | dwell | scroll | idle. */
  exitIntent: (trigger?: string) => send('exit_intent_shown', trigger ? { trigger } : {}),
  error: (params: { message: string; source?: string; fatal?: boolean }) =>
    send('app_error', { ...params, message: String(params.message ?? '').replace(/([?&]d=)[^&#\s'"]+/g, '$1removed') }),
};

export type Track = typeof track;
