import type { FitProfile } from './catalog';
/**
 * Smart Amazon affiliate link builder.
 *
 * Source of truth: `src/lib/amazon-asin-cache.json`, populated by
 * `scripts/resolve-amazon-asins.mjs` which queries SerpAPI's Amazon engine
 * and validates each result title against the brand + model tokens (strictly:
 * see scripts/asin-match.mjs), and audited offline by
 * `scripts/audit-asin-cache.mjs`.
 *
 * Lookup is keyed by SHOE ID (not the unreliable `amazonASIN` field on the
 * shoe record, which historically held placeholder values). When a verified
 * ASIN exists for a given shoe id, we link directly to /dp/{ASIN}.
 * If no verified ASIN exists, we return null. Never send users to Amazon
 * search pages from product CTAs.
 *
 * An entry in the cache is AUTHORITATIVE even when its `asin` is null: it means
 * "we looked, and there is no listing we trust", so the legacy `asinHint` is
 * never used. A legacy hint alone does not establish the listing identity.
 *
 * Affiliate tag `papalex-gutf-20` is preserved on every Amazon URL.
 */
import asinCache from './amazon-asin-cache.json';

const AFFILIATE_TAG = 'papalex-gutf-20';

type CacheEntry = { asin: string | null; title?: string; url?: string };
const CACHE = asinCache as Record<string, CacheEntry>;
const ASIN_RE = /^[A-Z0-9]{10}$/;

const directAmazonUrl = (asin: string): string =>
  `https://www.amazon.com/dp/${asin.toUpperCase()}/?tag=${AFFILIATE_TAG}`;

/**
 * Returns a verified direct /dp/ link for a shoe, or null when we cannot
 * confidently produce a direct product page.
 *
 * The catalog ID must be mapped. A legacy ASIN hint is never evidence.
 */
export function getAmazonLinkForShoe(
  shoeId: string,
  _brand: string,
  _model: string,
  _asinHint?: string | null,
): string | null {
  const cached = CACHE[shoeId];
  if (cached?.asin && ASIN_RE.test(cached.asin.toUpperCase())) {
    return directAmazonUrl(cached.asin);
  }
  return null;
}

/** Our cached destinations are US examples without guaranteed sex, width or size. */
export function listingForProfile(shoeId: string, fit?: FitProfile): string | null {
  if ((fit?.market && fit.market !== 'US') || fit?.sex || fit?.width || fit?.sizeUS || fit?.toeRoom) return null;
  const title = CACHE[shoeId]?.title;
  if (!title || isWomensListingTitle(title) || /\b(wide|2e|4e|narrow|woven|waterproof|junior|kids|youth)\b/i.test(title)) return null;
  return getAmazonLinkForShoe(shoeId, '', '');
}

/** Direct, affiliate-tagged product URL for an ASIN (gear and other non-shoe products). */
export const amazonProductUrl = (asin: string): string => directAmazonUrl(asin);

/** True when the stored Amazon listing title is a women's-only version. */
export const isWomensListingTitle = (title: string | undefined): boolean => {
  if (!title) return false;
  const t = title.toLowerCase();
  return /\bwomen['’]?s?\b/.test(t) && !/\bmen['’]?s?\b/.test(t.replace(/women['’]?s?/g, ''));
};

/**
 * A short, honest note to show next to the Amazon button when the linked
 * listing is not the men's/unisex sample our specs describe, or null.
 */
export function getAmazonListingNote(shoeId: string): string | null {
  return isWomensListingTitle(CACHE[shoeId]?.title) ? "women's version" : null;
}

/**
 * @deprecated Use `getAmazonLinkForShoe(shoeId, brand, model)` instead.
 */
export function getAmazonAffiliateLink(
  brand: string,
  model: string,
  asin?: string | null,
): string | null {
  return getAmazonLinkForShoe(`${brand}-${model}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'), brand, model, asin);
}
