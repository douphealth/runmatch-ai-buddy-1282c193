import { describe, expect, it, vi } from 'vitest';
import imageCache from './amazon-image-cache.json';
import asinCache from './amazon-asin-cache.json';
import { getAmazonListingImage, resolveShoePhoto } from './amazon-images';
import { hasVerifiedPhoto } from './shoe-images';
import { allShoesIncludingHidden, isBuyable, shoeDatabase } from './shoe-database';

type ImageEntry = { shoeId: string; asin: string; url: string; title: string };
const images = imageCache as Record<string, ImageEntry>;
const asins = asinCache as Record<string, { asin: string | null }>;
const byId = (id: string) => shoeDatabase.find((s) => s.id === id)!;

describe('Amazon listing photos', () => {
  it('are Amazon-hosted URLs for the same ASIN we link to', () => {
    for (const [slug, e] of Object.entries(images)) {
      expect(e.url, slug).toMatch(/^https:\/\/m\.media-amazon\.com\/images\/I\/[\w%+.-]+\.jpg$/);
      expect(asins[e.shoeId]?.asin, `${slug}: photo is for ${e.asin} but the Buy button goes elsewhere`).toBe(e.asin);
    }
  });

  it('fill the gap for shoes whose own photo cannot be trusted', () => {
    const shoe = byId('mizuno-wave-inspire-21');
    expect(hasVerifiedPhoto(shoe)).toBe(false);
    const photo = resolveShoePhoto(shoe);
    expect(photo?.source).toBe('amazon');
    expect(photo?.url).toContain('m.media-amazon.com');
  });

  it('come first: the photo on the listing the Buy button opens beats a bundled photo', () => {
    const photo = resolveShoePhoto(byId('brooks-ghost-17'));
    expect(photo?.source).toBe('amazon');
    expect(photo?.url).toContain('m.media-amazon.com');
  });

  it('are available for every shoe that has a verified Amazon listing (re-run: node scripts/amazon-catalog.mjs images --all)', () => {
    for (const s of shoeDatabase) {
      if (asins[s.id]?.asin) expect(getAmazonListingImage(s), `${s.id}: has an Amazon link but no matching listing photo`).not.toBeNull();
    }
  });

  it('leave a verified bundled photo in place only for shoes without a listing photo', () => {
    for (const s of shoeDatabase) {
      if (getAmazonListingImage(s)) continue;
      const photo = resolveShoePhoto(s);
      if (hasVerifiedPhoto(s)) expect(photo?.source, s.id).toBe('local');
      else expect(photo, s.id).toBeNull();
    }
  });

  it('are never invented: shoes without a verified Amazon listing render no fabricated photo', () => {
    const unlinked = allShoesIncludingHidden.filter((s) => !isBuyable(s));
    expect(unlinked.length).toBeGreaterThan(0);
    for (const s of unlinked) {
      expect(asins[s.id]?.asin ?? null, `${s.id}`).toBeNull();
      expect(getAmazonListingImage(s), `${s.id}`).toBeNull();
      if (shoeDatabase.some((x) => x.id === s.id)) {
        expect(resolveShoePhoto(s), `${s.id} must fall back to studio frame`).toBeNull();
      }
    }
    for (const s of shoeDatabase.filter((x) => isBuyable(x))) {
      expect(resolveShoePhoto(s)?.source, `${s.id} needs its listing photo`).toBe('amazon');
    }
  });

  it('are ignored once the ASIN behind them changes', async () => {
    vi.resetModules();
    vi.doMock('./amazon-link', () => ({ getAmazonLinkForShoe: () => 'https://www.amazon.com/dp/B000000000/?tag=x' }));
    const mod = await import('./amazon-images');
    expect(mod.getAmazonListingImage(byId('mizuno-wave-inspire-21'))).toBeNull();
    vi.doUnmock('./amazon-link');
    vi.resetModules();
    expect(getAmazonListingImage(byId('mizuno-wave-inspire-21'))).not.toBeNull();
  });
});
