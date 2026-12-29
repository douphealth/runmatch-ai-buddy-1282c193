import images from '../../src/lib/amazon-image-cache.json' with { type: 'json' };
import catalog from './catalog.json' with { type: 'json' };

const byAsin = new Map(Object.values(images).map(image => [image.asin, image.url]));
const verified = new Map(catalog.flatMap(row => {
  const asin = row.affiliate_url?.split('/dp/')[1]?.split('/')[0];
  return asin ? [[row.sku, asin]] : [];
}));

export function listingPhoto(shoe) {
  const asin = verified.get(shoe?.sku);
  if (!asin || !shoe?.affiliate_url?.includes('/dp/' + asin + '/')) return null;
  const url = byAsin.get(asin);
  return url?.startsWith('https://m.media-amazon.com/images/I/') ? url : null;
}
