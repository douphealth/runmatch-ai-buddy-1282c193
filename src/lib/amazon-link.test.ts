import { describe, expect, it } from 'vitest';
import { getAmazonLinkForShoe, listingForProfile } from './amazon-link';
import asinCache from './amazon-asin-cache.json';

describe('getAmazonLinkForShoe', () => {
  it('returns a direct /dp/ URL with affiliate tag for verified cached ASINs', () => {
    const asin = (asinCache as Record<string, { asin: string }>)['nike-pegasus-41'].asin;
    expect(asin).toMatch(/^[A-Z0-9]{10}$/);
    expect(getAmazonLinkForShoe('nike-pegasus-41', 'Nike', 'Pegasus 41')).toBe(`https://www.amazon.com/dp/${asin}/?tag=papalex-gutf-20`);
  });

  it('keeps US examples out of other markets and exact fit requests', () => {
    const id = 'nike-pegasus-41';
    expect(listingForProfile(id,{market:'US'})).toContain('amazon.com/dp/');
    expect(listingForProfile(id,{market:'AU'})).toBeNull();
    expect(listingForProfile(id,{sizeUS:9})).toBeNull();
    expect(listingForProfile(id,{sex:'women'})).toBeNull();
    expect(listingForProfile(id,{width:'wide'})).toBeNull();
    expect(listingForProfile('nb-more-trail-v3')).toBeNull();
  });

  it('never promotes an uncached hint to a verified link', () => {
    expect(getAmazonLinkForShoe('uncached-shoe', 'Test', 'Model', 'b012345678')).toBeNull();
  });

  it('suppresses Amazon CTAs instead of emitting search URLs for missing or placeholder ASINs', () => {
    expect(getAmazonLinkForShoe('uncached-shoe', 'Test', 'Model')).toBeNull();
    expect(getAmazonLinkForShoe('uncached-shoe', 'Test', 'Model', 'SEARCH')).toBeNull();
    expect(getAmazonLinkForShoe('uncached-shoe', 'Test', 'Model', '')).toBeNull();
  });
});
