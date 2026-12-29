/**
 * What the MAKER says about a shoe: weight with the size it was weighed in, foam heights, foam, plate, widths, price.
 *
 * Used by the comparison pages (comparison-answer.ts) and for the weight and width lines on the shoe pages. It is kept
 * apart from shoe-database.ts on purpose: the quiz scores every shoe on one common scale (about a men's US 9), while
 * makers publish different sample sizes (Nike a US 10, adidas a UK 8.5). A comparison has to say which size a number is for.
 *
 * Rules
 *  - Only figures shown by the maker. Something we could not confirm there is left out, never guessed.
 *  - `via: 'page'`   = we opened the maker's own page or press release.
 *    `via: 'search'` = the maker's site refuses automated requests (or took the page down), so the figure was read from the
 *                      search index of the maker's own domain. Confirm these by eye when you next touch the record.
 *  - `shop` = what an authorised US running shop shows for the same shoe, on a page we opened. It never replaces the maker's
 *    figure. shopConfirms() compares the two, and the page names only the figures on which they agree.
 *  - `wide` and `widthOptions` in shoe-database.ts must agree: only a confirmed wide size counts as one in the quiz.
 *  - `listUSD` is the maker's US list price, never a shop's or Amazon's price, and never a sale price.
 *  - Sources and corrections are written down in docs/CATALOG.md.
 *
 * Pure data: no React, no browser globals.
 */
import type { Shoe } from './shoe-database';

/** The day the figures below were read. Bump it only after checking them again. */
export const FACTS_CHECKED = '2026-12-25';
export const FACTS_CHECKED_LABEL = 'December 2026';

/** What the shoe is for, in finer steps than `Shoe.category`. */
export type ShoeKind = 'daily' | 'speed' | 'race' | 'trail' | 'max-cushion' | 'stability' | 'long-run';

export interface ShopCheck {
  name: string;
  url: string;
  oz?: number;
  heelMM?: number;
  forefootMM?: number;
  usd?: number;
  widths?: string[];
}

export interface ShoeFacts {
  weightG?: number;
  /** Size the maker weighed, when it says so. */
  weightSize?: string;
  heelMM?: number;
  forefootMM?: number;
  /** Main foam first. */
  foams?: string[];
  /** Carbon plate or rods. Left out when the maker mentions none. */
  plate?: string;
  /** 'yes' = the maker sells wider versions. 'no' = the maker's page offers one width. 'unconfirmed' = we found none, but could not open the maker's page. */
  wide?: 'yes' | 'no' | 'unconfirmed';
  listUSD?: number;
  /** Price in the maker's own launch announcement, when that is what we have. */
  launchUSD?: number;
  kind?: ShoeKind;
  /** Maker page. No url when the maker has taken the page down. */
  source: { url?: string; via: 'page' | 'search' };
  /** The same shoe at an authorised US running shop, as printed there (men's weight in oz, full price in US dollars). */
  shop?: ShopCheck;
  /** Our own review on gearuptofit.com. */
  review?: string;
  /** Another article of ours that answers a neighbouring question. */
  alsoRead?: { label: string; url: string };
  /** A successor that is not in our data (no buyable listing yet), with what the maker says about it. */
  successor?: { text: string; review?: string };
  /** What the linked Amazon listing shows when it is a variant of the shoe. Completes "The Amazon listing we link … is the …". */
  listingNote?: string;
}

const REVIEW = 'https://gearuptofit.com/review/';
const BROOKS = 'https://www.brooksrunning.com/en_us/mens/shoes/';
const fleetFeet = (page: string, seen: Omit<ShopCheck, 'name' | 'url'>): ShopCheck => ({ name: 'Fleet Feet', url: `https://www.fleetfeet.com/products/mens-${page}`, ...seen });

export const SHOE_FACTS: Readonly<Record<string, ShoeFacts>> = {
  // --- Nike: weights are for a men's US 10 (UK 9) ---------------------------------------------------------------
  'nike-pegasus-41': {
    weightG: 297, weightSize: "men's US 10", foams: ['ReactX'], wide: 'yes', listUSD: 145,
    source: { via: 'search' }, // nike.com/t/pegasus-41-...-LMhfRGdO/FD2722-002, taken down by Nike (US, UK and Canada)
    shop: fleetFeet('nike-pegasus-41-2025', { oz: 10.4, heelMM: 37, forefootMM: 27, usd: 140 }), // the shop asks up to $140; $145 is what Nike's US site showed last
    review: `${REVIEW}nike-pegasus-41/`,
  },
  'nike-pegasus-42': {
    weightG: 300, weightSize: "men's US 10", foams: ['ReactX'], wide: 'yes', listUSD: 145,
    source: { url: 'https://www.nike.com/t/pegasus-42-mens-road-running-shoes-S1bYkOza/IB1873-001', via: 'page' },
    review: `${REVIEW}nike-pegasus-42/`,
  },
  'nike-pegasus-premium': {
    weightG: 325, weightSize: "men's US 10", foams: ['ZoomX', 'ReactX'], wide: 'unconfirmed', listUSD: 220,
    source: { url: 'https://www.nike.com/t/pegasus-premium-mens-road-running-shoes-kWXqW9yR/IF9630-001', via: 'page' },
    review: `${REVIEW}nike-pegasus-premium/`,
  },
  'nike-vaporfly-3': {
    weightG: 200, weightSize: "men's US 10", foams: ['ZoomX'], plate: 'Full-length carbon plate',
    source: { via: 'search' }, // nike.com/my/t/vaporfly-3-road-racing-shoes-xsDgvM, taken down by Nike
    shop: fleetFeet('nike-vaporfly-3', { oz: 7.1 }),
  },
  'nike-vaporfly-4': {
    weightG: 190, weightSize: "men's US 10", foams: ['ZoomX'], plate: 'Full-length carbon plate', wide: 'unconfirmed', listUSD: 270, launchUSD: 260,
    source: { url: 'https://www.nike.com/t/vaporfly-4-mens-road-racing-shoes-HK05JWOf/HF6414-106', via: 'page' },
    review: `${REVIEW}nike-vaporfly-4/`,
  },
  'nike-alphafly-3': {
    weightG: 218, weightSize: "men's US 10", foams: ['ZoomX'], plate: 'Full-length carbon plate, plus two Air Zoom units under the forefoot',
    source: { url: 'https://www.nike.com/ca/t/alphafly-3-mens-road-racing-shoes-igltD4oD', via: 'page' }, // Nike Canada; the US page is gone
    successor: { text: 'Nike has already replaced the Alphafly 3 with the Alphafly 4', review: `${REVIEW}nike-alphafly-4/` },
  },

  // --- Hoka -------------------------------------------------------------------------------------------------------
  'hoka-bondi-9': {
    weightG: 297, heelMM: 43, forefootMM: 38, foams: ['Supercritical EVA'], wide: 'yes', listUSD: 175,
    source: { url: 'https://www.hoka.com/en/us/mens-everyday-running-shoes/bondi-9/1162011.html', via: 'search' },
    shop: fleetFeet('hoka-bondi-9', { oz: 10.5, heelMM: 43, forefootMM: 38, usd: 175, widths: ['D', '2E', '4E'] }),
    review: `${REVIEW}hoka-bondi-9/`,
    successor: { text: 'Hoka has set 14 January 2027 as the launch day of the Bondi 10' }, // hoka.com US and Fleet Feet's launch calendar
  },
  'hoka-clifton-10': {
    weightG: 278, heelMM: 42, forefootMM: 34, foams: ['Compression-molded EVA'], wide: 'yes', listUSD: 155,
    source: { url: 'https://www.hoka.com/en/us/mens-everyday-running-gear/clifton-10/1162030.html', via: 'search' },
    shop: fleetFeet('hoka-clifton-10', { oz: 9.8, heelMM: 42, forefootMM: 34, widths: ['D', '2E'] }),
    review: `${REVIEW}hoka-clifton-10/`,
  },
  'hoka-mach-6': {
    weightG: 232, foams: ['Supercritical foam'], wide: 'yes', listUSD: 140,
    source: { url: 'https://www.hoka.com/en/us/mens-everyday-running-gear/mach-6/1147790.html', via: 'search' },
    shop: fleetFeet('hoka-mach-6', { oz: 8.2, heelMM: 37, forefootMM: 32, usd: 140 }),
  },
  'hoka-mach-7': {
    weightG: 237, foams: ['Supercritical foam'], wide: 'yes', listUSD: 145,
    source: { url: 'https://www.hoka.com/en/us/mens-road/mach-7/1171904.html', via: 'search' },
    shop: fleetFeet('hoka-mach-7', { oz: 8.3, heelMM: 37, forefootMM: 32, usd: 145, widths: ['D', '2E'] }),
  },
  'hoka-speedgoat-6': {
    weightG: 278, weightSize: "men's US 9.5", heelMM: 40, forefootMM: 35, wide: 'yes', listUSD: 155, // hoka.com US lists a "Men's Speedgoat 6 Wide"
    source: { url: 'https://www.hoka.com/en/us/mens-trail/speedgoat-6/1147791.html', via: 'search' },
    shop: fleetFeet('hoka-speedgoat-6', { oz: 9.8, heelMM: 40, forefootMM: 36, usd: 155, widths: ['D'] }),
  },

  // --- Brooks -----------------------------------------------------------------------------------------------------
  'brooks-ghost-17': {
    weightG: 286, foams: ['DNA LOFT v3'], wide: 'yes', listUSD: 150,
    source: { url: 'https://www.brooksrunning.com/en_gb/mens/road-running-shoes/ghost-17/110442.html', via: 'page' }, // Brooks UK; the US page is gone. Foam: Brooks' "Ghost evolution" article
    shop: fleetFeet('brooks-ghost-17', { oz: 10.1, heelMM: 36.5, forefootMM: 26.5, usd: 150, widths: ['4E'] }),
    review: `${REVIEW}brooks-ghost-17/`,
  },
  'brooks-ghost-18': {
    weightG: 289, foams: ['DNA LOFT v3'], wide: 'yes', listUSD: 150,
    source: { url: `${BROOKS}road-running-shoes/ghost-18/110493.html`, via: 'page' },
    review: `${REVIEW}brooks-ghost-18/`,
  },
  'brooks-glycerin-23': {
    weightG: 301, foams: ['DNA TUNED'], wide: 'yes', listUSD: 175,
    source: { url: `${BROOKS}road-running-shoes/glycerin-23/110476.html`, via: 'page' },
  },
  'brooks-glycerin-max-2': {
    weightG: 320, heelMM: 45, forefootMM: 39, foams: ['DNA TUNED'], wide: 'no', listUSD: 200,
    source: { url: `${BROOKS}road-running-shoes/glycerin-max-2/110479.html`, via: 'page' },
    review: `${REVIEW}brooks-glycerin-max-2/`,
    successor: { text: 'Brooks already sells a Glycerin Max 3' },
  },
  'brooks-adrenaline-gts-25': {
    weightG: 301, heelMM: 37, forefootMM: 27, foams: ['DNA LOFT v3'], wide: 'yes', listUSD: 155,
    source: { url: `${BROOKS}road-running-shoes/adrenaline-gts-25/110454.html`, via: 'page' }, // foam and foam heights: Brooks' "Adrenaline GTS evolution" article
    successor: { text: 'Brooks already sells an Adrenaline GTS 26' },
  },
  'brooks-cascadia-20': {
    weightG: 306, foams: ['DNA FLASH v2'], wide: 'yes', listUSD: 160,
    source: { url: `${BROOKS}trail-shoes/cascadia-20/110489.html`, via: 'page' },
  },

  // --- New Balance ------------------------------------------------------------------------------------------------
  'nb-1080-v14': {
    weightG: 298, foams: ['Fresh Foam X'], wide: 'yes', listUSD: 165,
    source: { via: 'search' }, // newbalance.com/pd/fresh-foam-x-1080v14/M1080V14-46302.html, taken down by New Balance
    shop: fleetFeet('new-balance-fresh-foam-x-1080-v14', { oz: 10.4, heelMM: 38, forefootMM: 32, usd: 165 }),
    review: `${REVIEW}new-balance-1080-v14/`,
  },
  'nb-1080-v15': {
    weightG: 261, foams: ['Infinion'], wide: 'yes', listUSD: 170,
    source: { url: 'https://www.newbalance.com/pd/1080v15/M1080V15_RU-FTW-802829-PMG-NA.html', via: 'search' },
    shop: fleetFeet('new-balance-1080-v15', { oz: 9.2, heelMM: 39.9, forefootMM: 33.9, usd: 170, widths: ['B', 'D', '2E', '4E'] }),
    review: `${REVIEW}new-balance-1080v15/`,
  },

  // --- adidas: weights are for a men's UK 8.5 (US 9) ------------------------------------------------------------
  'adidas-boston-13': {
    weightG: 253, weightSize: "men's US 9", heelMM: 36, forefootMM: 30, foams: ['Lightstrike Pro'], plate: 'Energyrods 2.0 (rods, not a plate)', wide: 'unconfirmed', listUSD: 160,
    source: { url: 'https://www.adidas.com/us/adizero-boston-13-shoes/JS4941.html', via: 'search' },
    shop: fleetFeet('adidas-adizero-boston-13', { oz: 9.2, heelMM: 38, forefootMM: 31, usd: 160, widths: ['D'] }),
    review: `${REVIEW}adidas-adizero-boston-13/`,
  },
  'adidas-evo-sl': {
    weightG: 224, weightSize: "men's US 9", heelMM: 38, forefootMM: 32, foams: ['Lightstrike Pro'], wide: 'unconfirmed', listUSD: 150,
    source: { url: 'https://www.adidas.com/us/adizero-evo-sl-shoes/KJ1363.html', via: 'search' },
    shop: fleetFeet('adidas-adizero-evo-sl', { oz: 7.5, heelMM: 40, forefootMM: 33.5, usd: 150, widths: ['D'] }),
    review: `${REVIEW}adidas-evo-sl/`,
    alsoRead: { label: 'adidas EVO SL EXO: how it differs from the EVO SL', url: `${REVIEW}adidas-adizero-evo-sl-exo/` },
    successor: { text: 'adidas launched the EVO SL 2 on 1 December 2026' },
    listingNote: 'Woven version, so its upper differs from the standard shoe',
  },
  'adidas-adios-pro-4': {
    weightG: 200, weightSize: "men's US 9", heelMM: 39, forefootMM: 33, foams: ['Lightstrike Pro'], plate: 'Energyrods 2.0 (rods, not a plate)', listUSD: 250,
    source: { url: 'https://www.adidas.com/bh/en/adizero-adios-pro-4-shoes/JR1094.html', via: 'search' },
    shop: fleetFeet('adidas-adizero-adios-pro-4-2025', { oz: 7, heelMM: 39, forefootMM: 33, usd: 250, widths: ['D'] }),
    review: `${REVIEW}adidas-adios-pro-4/`,
  },

  // --- ASICS ------------------------------------------------------------------------------------------------------
  'asics-novablast-5': {
    weightG: 255, foams: ['FF BLAST MAX'], wide: 'yes', listUSD: 150, launchUSD: 140, kind: 'daily',
    source: { url: 'https://www.asics.com/us/en-us/novablast--5/p/ANA_1011B974-250.html', via: 'search' },
    shop: fleetFeet('asics-novablast-5', { oz: 8.9, heelMM: 41.5, forefootMM: 33.5, usd: 150, widths: ['D'] }), // the wide one has its own number at ASICS, 1011B975
    review: `${REVIEW}asics-novablast-5/`,
  },
  'asics-novablast-6': {
    weightG: 253, heelMM: 41.5, forefootMM: 33.5, foams: ['FF BLAST MAX', 'FF TURBO SQUARED'], wide: 'yes', listUSD: 155, launchUSD: 150, kind: 'daily',
    source: { url: 'https://www.asics.com/us/en-us/novablast-6/p/ANA_1011C243-250.html', via: 'search' },
    shop: fleetFeet('asics-novablast-6', { oz: 8.8, heelMM: 40.5, forefootMM: 32.5, usd: 155, widths: ['D', '2E'] }),
    review: `${REVIEW}asics-novablast-6/`,
  },
  'asics-novablast-4': {
    heelMM: 40.5, forefootMM: 32.5, wide: 'yes', launchUSD: 140, // the page we could read lists the women's weight only, so no weight here
    source: { via: 'search' },
    shop: fleetFeet('asics-novablast-4', { oz: 9.2, heelMM: 41.5, forefootMM: 33.5, usd: 140 }),
    review: `${REVIEW}asics-novablast-4/`,
  },
  'asics-gel-kayano-32': {
    weightG: 300, foams: ['FF BLAST PLUS'], wide: 'yes', listUSD: 165,
    source: { url: 'https://www.asics.com/us/en-us/gel-kayano-32/p/ANA_1011C052-001.html', via: 'search' },
    shop: fleetFeet('asics-gel-kayano-32', { oz: 10.5, heelMM: 40, forefootMM: 32, usd: 165 }),
    review: `${REVIEW}running-shoes/asics-mens-gel-kayano-32/`,
  },
  'asics-gel-kayano-33': {
    weightG: 298, heelMM: 40, forefootMM: 32, foams: ['FF BLAST MAX', 'FF BLAST PLUS'], wide: 'yes', listUSD: 170,
    source: { url: 'https://corp.asics.com/en/press/article/the-new-gel-kayanotm-33-shoe-introduces-fluidsupporttm-technology-for-a-new-era-of-plush-stability-and-comfort', via: 'page' },
  },
  'asics-gel-nimbus-28': {
    weightG: 281, foams: ['FF BLAST PLUS'], wide: 'yes', listUSD: 170,
    source: { url: 'https://www.asics.com/us/en-us/gel-nimbus-28/p/ANA_1011C127-001.html', via: 'search' },
    shop: fleetFeet('asics-gel-nimbus-28', { oz: 9.9, heelMM: 43.5, forefootMM: 35.5, usd: 170, widths: ['D', '2E', '4E'] }),
    review: `${REVIEW}asics-gel-nimbus-28/`,
    successor: { text: 'ASICS already sells a Gel-Nimbus 29' },
  },
  'asics-superblast-3': {
    weightG: 239, heelMM: 46.5, forefootMM: 38.5, foams: ['FF LEAP', 'FF BLAST PLUS'], launchUSD: 200, kind: 'long-run',
    source: { url: 'https://corp.asics.com/en/press/article/unleash-more-energy-to-move-body-and-mind-%E2%80%93-asics-launches-the-next-generation-superblasttm-3-with-new-ff-leaptm-foam-technology', via: 'page' },
    review: `${REVIEW}asics-superblast-3/`,
  },

  // --- Saucony, On, Salomon --------------------------------------------------------------------------------------
  'saucony-ride-19': {
    weightG: 255, heelMM: 36, forefootMM: 28, foams: ['PWRRUN+'], wide: 'yes', listUSD: 145,
    source: { url: 'https://www.saucony.com/en/buyers-guide/', via: 'page' },
    review: `${REVIEW}saucony-ride-19/`,
  },
  'saucony-endorphin-pro-4': {
    weightG: 212, heelMM: 39.5, forefootMM: 31.5, foams: ['PWRRUN PB', 'PWRRUN HG'], plate: 'Full carbon plate',
    source: { url: 'https://www.saucony.com/DE/en_GR/endorphin-pro-4/58850M.html', via: 'page' },
  },
  'saucony-kinvara-15': {
    weightG: 200, heelMM: 29, forefootMM: 25, foams: ['PWRRUN'], listUSD: 120,
    source: { via: 'search' }, // saucony.com/en/kinvara-15/, taken down by Saucony
    shop: fleetFeet('saucony-kinvara-15', { oz: 7, heelMM: 29, forefootMM: 25, usd: 120, widths: ['D'] }),
  },
  'on-cloudsurfer-2': {
    weightG: 260, weightSize: "men's EU 42", heelMM: 32, forefootMM: 23, foams: ['Helion'], wide: 'yes', listUSD: 160,
    source: { url: 'https://press.on-running.com/cloudsurfer-2-pba4rb', via: 'page' }, // wide: on.com/en-us/products/cloudsurfer-2-wide-m-3mf3102
    successor: { text: 'On launched the Cloudsurfer 3 in running shops on 1 October 2026 and says its own site follows in early 2027' },
    review: `${REVIEW}on-cloudsurfer-2/`,
  },
  'salomon-speedcross-6': {
    weightG: 298, heelMM: 32, forefootMM: 22, wide: 'yes', listUSD: 150, // the US page rounds the weight to 11 oz; 298 g and the heights are from the search index
    source: { url: 'https://www.salomon.com/en-us/product/speedcross-6-lg9212', via: 'page' },
  },
};

export const factsFor = (shoe: Pick<Shoe, 'id'>): ShoeFacts | undefined => SHOE_FACTS[shoe.id];

/** Grams to ounces the way shoe makers print them. */
export const toOz = (g: number): string => (g / 28.35).toFixed(1);

/** The maker's weight with its size when we have it, else the weight in our catalog. */
export function weightOf(shoe: Shoe): { grams: number; size: string; fromMaker: boolean } {
  const f = factsFor(shoe);
  return f?.weightG ? { grams: f.weightG, size: f.weightSize ?? "men's sample", fromMaker: true } : { grams: shoe.weightGrams, size: "men's sample", fromMaker: false };
}

/** Wide sizes: what the maker sells first, our catalog second. `null` = we could not confirm it. */
export function hasWide(shoe: Shoe): boolean | null {
  const f = factsFor(shoe);
  if (f?.wide === 'yes') return true;
  if (f?.wide === 'no') return false;
  if (f?.wide === 'unconfirmed') return null;
  return shoe.widthOptions;
}

/** The figures on which the shop agrees with the maker, for the source line. A rounding step of 0.1 oz is about 3 g. */
export function shopConfirms(f: ShoeFacts): string[] {
  const s = f.shop;
  if (!s) return [];
  const out: string[] = [];
  if (f.weightG && s.oz && Math.abs(f.weightG - s.oz * 28.35) <= 3) out.push('weight');
  if (f.heelMM && f.heelMM === s.heelMM && f.forefootMM === s.forefootMM) out.push('foam height');
  if (s.usd && s.usd === (f.listUSD ?? f.launchUSD)) out.push('price');
  if (f.wide === 'yes' && s.widths?.some((w) => /^[24]E$/.test(w))) out.push('wide sizes');
  return out;
}

/** For the buy buttons on pages that show our width line: no "Wide" button for a wide size we could not confirm. */
export const withConfirmedWidth = (shoe: Shoe): Shoe => (hasWide(shoe) === null ? { ...shoe, widthOptions: false } : shoe);

/** Heel and forefoot foam height: the maker's figures, else the "36/26 mm stack" our catalog lists. */
export function stackOf(shoe: Shoe): { heel: number; forefoot: number; fromMaker: boolean } | null {
  const f = factsFor(shoe);
  if (f?.heelMM && f.forefootMM) return { heel: f.heelMM, forefoot: f.forefootMM, fromMaker: true };
  for (const h of shoe.highlights) {
    const m = h.match(/^([\d.]+)\/([\d.]+) mm stack$/);
    if (m) return { heel: Number(m[1]), forefoot: Number(m[2]), fromMaker: false };
  }
  return null;
}
