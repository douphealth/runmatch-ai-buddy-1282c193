# Shoe Finder catalog maintenance

The review roster in `src/lib/reviewed-models.json` controls recommendation eligibility. An affiliate cache update cannot promote a model, hide one, or change a score. The initial set preserves 206 existing choices. The raw list includes 12 more models pending evidence. Their legacy figures are excluded from the recommendation pool. Release-only rows, including the 880v16 listings, can appear in the evidence panel before a scoring record exists.

## Review a change

1. Run `npm run catalog:report`. The output in `catalog-report/inventory.json` includes the source rows, variants, pending records, original listing titles and images, unverified fields, possible next generations and exceptions. Missing fields mean unknown. A listing title describes one merchant example. It does not describe the whole family.
2. Use the manufacturer for the exact region and SKU. Add field values, URL, basis and the actual check date to `src/lib/catalog.ts`. Preserve the previous record and any different samples. Use the same sex, sample, method and market before comparing a drop to stack measurements. Keep lab values separate from the maker’s stated geometry. Never infer availability from a launch date. Never substitute a retail sale price for launch MSRP.
3. Treat numeric name matches as leads. Verify the family and edition, including GTX, GTS, width, sex and SKU. Confirm the local release before claiming regional status. A manufacturer listing does not establish current stock. Withhold conflicting measurements. Store verified links and dated field values separately from the editorial cushioning scale.
4. Add a recommendation only after a primary source, release review, complete scoring inputs and an exact model check. Keep `scripts/catalog/legacy-ids.json` frozen. Update the reviewed roster separately. Synchronize shared fields in the wear catalog, add a regression case and check the actual image, usage rights, storefront and affiliate tag before publishing. Do not copy a different width or sex into a missing link slot.
5. Run `node scripts/check-catalog.mjs`, `npm run typecheck`, `npm test`, `npm run build` and the signed-out checks in the release report. Have a reviewer inspect the data diff and exceptions. No update process writes directly to production.

## Weekly review

The read-only workflow runs on a public repository using a standard GitHub-hosted Ubuntu runner. It skips if the repository or visibility guard fails. There is a six-minute job limit. Results go to the log and job summary, with no paid scheduler, storage upload, billing retry, AI API or secrets. See [GitHub Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage). A branch-only workflow does not schedule production checks.

The permission register starts empty. No current source has a documented grant for recurring fetching in this project. The job still inventories the catalog and flags missing evidence. Read access during editorial verification does not by itself authorize a bot. Do not use the historical Amazon or scraping scripts below as a fallback.

For an approved source, add one reviewed HTTPS URL per entry to `scripts/catalog/permissions.json`. Include `terms` with the permission reference, `permissionReviewed` in YYYY-MM-DD format, `market`, `format` and the exact `sku` for single products. Formats are `manufacturer` for Product JSON-LD, `collection` for Product or ItemList discovery and `merchant` for licensed JSON feeds. Optional `etag` and `hash` come from the last reviewed response. Keep credentials and private URLs out of this public repository. Never enable an endpoint with metered charges.

Run `npm run catalog:report -- --weekly` for the same check. Permission expires after 90 days. Check only stale sources after 30 days, at most eight hosts and one product request per host. The request respects robots.txt, delays, short timeouts, response size limits and a no-redirect rule. A failed or partial source leaves the prior value and date intact. The exception report marks it stale and requests review. A 304 or identical hash is not a new verification date. Unreviewed feed offers stay out of the UI.

## Historical implementation notes

These notes describe previous releases. The old policy of requiring Amazon data for all recommendations has been retired.


As of **20 Oct 2026**: **218 shoes in the data file, 206 in the app** (18 brands), every one with a /dp/ link carrying our tag and its listing's photo; 206 were in stock when checked. The other **12 are hidden, not deleted**: hoka-cielo-x1-3 and mizuno-wave-rider-28 (their only Amazon listing is "Currently unavailable"), and adidas-adios-9, adidas-takumi-sen-10, adidas-evo-sl-2, asics-gel-nimbus-29, asics-metaspeed-sky-paris, on-cloudboom-strike-ls, on-cloudeclipse-2, salomon-s-lab-genesis, salomon-sense-ride-6, salomon-ultra-glide-3 (no Amazon US listing for that exact model). `npm run build` prints the hidden list. A hidden shoe returns by itself once `node scripts/amazon-catalog.mjs resolve --write <id>` and `images --all` find an in-stock listing.

## What changed on 19 Oct 2026 and why

| Problem found | Fix |
|---|---|
| Only 3 of 87 shoes were stability shoes, so overpronators and flat-footed runners got thin results. | 21 stability shoes added, 3 -> 24 (Gel-Kayano 33, GT-2000 15, GT-1000 15, Hurricane 26, Guide 19, Structure 26, Arahi 9, Gaviota 6, Wave Inspire 22, Cloudrunner 3, 860 v15 and more). |
| **No** shoe under $100, so the "under $100" quiz answer could never be satisfied. | 21 shoes at or under $100 (Revolution 8, Gel-Contend 9, Versablast 4, Runfalcon 5, Charged Assert 10, Revel 9, Trace 3, Arishi v4, 680 v9 and more). |
| 8 Buy links pointed at ASINs Amazon no longer returned; 24 linked listings were out of stock. | 48 shoes moved to a current, in-stock listing; `verify` now reports 0 problems. |
| About 45 of the ~75 existing shoes that could be checked disagreed with the maker's drop (1 mm or more) or weight (12 g or more): Ghost 17 at 12 mm instead of 10, Evo SL at 10 mm instead of 6.5, Hyperion Max 3 at 230 g instead of 281. | 97 drop, weight and MSRP figures corrected across 74 shoes to the maker-stated values (wrong-version matches excluded by hand); `lastVerified` set to 2026-10-19 on those. |
| Photos came from an old scrape that was only checked for byte-duplicates, not for showing the right model or colourway. | The photo is now the one on the **linked Amazon listing**; a bundled photo is only a fallback. Every photo was looked at on contact sheets and loads (HTTP 200, no duplicates). |
| "Long run" rotation slot could be a carbon racer (it only looked at the cushion number). | Race and speed shoes can no longer fill the long-run slot. |
| Budget page listed the cheapest shoes first, against its own advice. | Ranked by value: cushioning, recency, wide sizes, closeness to $100. |

## The rules every added shoe passed

1. **Amazon, from Amazon's own catalog (Creators API):** the exact model words are in the listing title in order; right brand; not kids', women's-only, GTX/Mid/BOA variants; **in stock with a price**; has a photo. Read every title by hand afterwards: kids' sizes ("EL C ... 1 US"), BOA variants and ambiguous titles slip past the code (they were caught this way).
2. **Specs:** drop, weight (men's), stack heights, terrain, arch support, widths and MSRP come from the maker's own figures as listed on RunRepeat's "Specs (brand)" block (`scripts/catalog/specs.cjs`). Where Amazon's own bullet text states a different drop, that conflict is resolved by hand (Arishi v4: Amazon says 6 mm, used) or the shoe is left out (Xodus Ultra 4: 4 mm vs 6 mm, left out). A wrong spec is worse than a missing shoe.
3. **Current models only:** no shoe whose newer generation is already in the database, no 2022-23 leftovers with a successor.
4. **No live prices anywhere** (Amazon Associates rule). Prices are used only as the launch price band; `priceUSD` is the MSRP.

## How each field is derived (so it can be audited)

* `category`: trail terrain -> `trail` (road + trail -> `hybrid`); arch support "stability" -> `stability`; pace "competition" -> `race`; heel stack >= 44 mm -> `max-cushion` (or `speed` if tempo and light); tempo and (<= 255 g or plated) -> `speed`; otherwise `daily`. A short list of overrides in the build step keeps lines consistent with how the existing catalog files them (Glycerin, Triumph, Cloudmonster are `max-cushion`; Rincon is neutral).
* `cushioning` (our own 1-10 scale, **not a lab measurement**): from the maker's heel stack: <= 26 mm 4, 27-29 5, 30-33 6, 34-38 7, 39-43 8, 44-47 9, >= 48 10; max-cushion at least 9, race at least 7, speed at most 8, never below 5.
* `pronation`: stability shoes `['overpronation']`, everything else `['neutral']`.
* `bestDistances`, `bestFor`, `injuryFriendly`: fixed rules per category (the same shapes the existing entries use), adjusted by weight, price and drop (for example budget shoes top out at half marathon; 10 mm and higher drops add `achilles`).
* `widthOptions`: the maker lists a Wide or X-Wide width.
* `highlights`: facts only (stack heights, carbon plate, rocker, drop, widths, weight).
* `year`: release year when RunRepeat gives one, otherwise the year of its first review.
* **Not verified:** `reviewURL` is the generic best-shoes guide and there is no `sourceURL`, so these shoes are recommendation-only (no indexable product page) and are labelled "Specs from manufacturer listings · confirm on the brand site". Add a real GearUpToFit review URL, a working maker `sourceURL` and `lastVerified` together, after checking the specs against that page.

## Adding or refreshing shoes (the whole routine)

```bash
export AMAZON_CREDENTIAL_FILE=<text file with the client id/secret pair>       # never commit it
# 1. candidates: .catalog-work/candidates.json  [{ "id": "brooks-ghost-19", "brand": "Brooks", "model": "Ghost 19", "rr": "brooks-ghost-19" }]
node scripts/catalog/specs.cjs brooks-ghost-19                                  # maker specs (stops on 403/429; never work around it)
node scripts/amazon-catalog.mjs discover .catalog-work/candidates.json --out .catalog-work/discovered.json
node scripts/catalog/build-entries.cjs review                                   # table + every Amazon title: read them all
node scripts/catalog/build-entries.cjs write
node scripts/amazon-catalog.mjs images --all                                    # photo URLs for every linked listing
node scripts/audit-shoe-images.mjs && npm test && npm run build
```

Monthly: `node scripts/amazon-catalog.mjs status` (stock), `resolve --refresh --write` (moves a shoe to a better-stocked listing), `images --all`, `verify --fix` (clears dead ASINs so the button is hidden, never wrong), `node scripts/audit-asin-cache.mjs`.

## Comparison pages: the pairs, the maker's figures and their sources (25 Dec 2026)

**How a page is made.** The pairs are in `src/lib/comparisons.ts`. The words come from fixed rules in `src/lib/comparison-answer.ts`, which reads the maker's figures from `src/lib/shoe-facts.ts`. The React page, the pre-rendered HTML, the FAQ data and the title all use the same function, so they cannot say different things. Nothing on these pages claims a test, a run, a rating or a shop price.

**What counts as a real difference** (constants at the top of `comparison-answer.ts`): more than 10 g when both weights are for the same size, 25 g when the sizes may differ, 3 mm of foam, 2 mm of drop, $10 of list price. Anything smaller is called small on the page.

**Why weights are kept twice.** `weightGrams` in `shoe-database.ts` is on one common scale (about a men's US 9), because the quiz compares all shoes with each other. Makers publish other sizes (Nike a US 10, adidas a UK 8.5). `shoe-facts.ts` holds the maker's figure **with its size**, and only that one is shown on comparison pages.

**Sources.** Each record in `shoe-facts.ts` names its source. `via: 'page'` = the maker's own page or press release was opened (Nike, Brooks, Saucony, Salomon, On, ASICS press releases). `via: 'search'` = the maker's site refuses automated requests (Hoka, New Balance, adidas, the ASICS shop) or has taken the page down (Pegasus 41, Vaporfly 3, 1080 v14, Kinvara 15, Novablast 4), so the figure was read from the search index of the maker's own domain. **Check those by eye in a normal browser when you next touch the record.** Every such record also carries `shop`: what Fleet Feet, a US running shop, prints for the same shoe on a page we opened. `shopConfirms()` compares the two, and the source line on the comparison page names only the figures that agree. The shop never replaces the maker's figure, and the page does not link to it. What could not be confirmed is left out and shows as "Not confirmed".

**Wide sizes are kept in two places and must agree** (a test checks it): `wide` in `shoe-facts.ts` and `widthOptions` in `shoe-database.ts`. Only `wide: 'yes'` counts as wide in the quiz. `'unconfirmed'` is shown as "could not confirm" and never recommended to a wide foot.

**The wear tracker has its own copy of the figures** in `cloudflare/wear/catalog.json`. A test fails when weight, price, width or drop there differs from `shoe-database.ts`.

**Corrected in `shoe-database.ts` (maker's figure, old -> new):**

| Shoe | Change |
|---|---|
| Pegasus 42 | price 140 -> 145 |
| Bondi 9 | price 165 -> 175; source link pointed to another shoe |
| Clifton 10 | weight 272 -> 278; exact source link |
| Ghost 17 | weight 290 -> 286; foam DNA LOFT v2 -> v3; exact source link |
| Adrenaline GTS 25 | foam DNA LOFT v2 -> v3 |
| Glycerin Max 2 | weight 310 -> 320 |
| EVO SL | drop 6.5 -> 6; foam DREAMSTRIKE+ -> LIGHTSTRIKE PRO |
| Novablast 5 | weight 260 -> 255; foam FF BLAST PLUS -> FF BLAST MAX; exact source link |
| Novablast 6 | weight 242 -> 253 |
| Kayano 32 | weight 310 -> 300; price 160 -> 165 |
| Kayano 33 | foam height 39/31 -> 40/32 mm |
| Nimbus 28 | foam name without "ECO" |
| Superblast 3 | weight 249 -> 239; foam FF TURBO PLUS -> FF LEAP; "Carbon plate" removed (ASICS names none) |
| Vaporfly 4 | "Narrow to X-wide sizes" removed (not confirmed at Nike) |
| Cloudsurfer 2 | foam name "Helion HF" -> "Helion foam" |
| Kinvara 15 | weight 190 -> 200 |

**Corrected later on 25 Dec 2026 (old -> new, where it was read):**

| Shoe | Change | Source |
|---|---|---|
| Adrenaline GTS 25 | price 140 -> 155 (moves from the $100-150 to the $150-200 answer) | brooksrunning.com/en_us, product page 110454 |
| Novablast 4, 5, 6 | wide sizes no -> yes | ASICS sells 1011B694, 1011B975 and 1011C242 (search index of asics.com); Novablast 6 2E also at Fleet Feet |
| Cloudsurfer 2 | wide sizes no -> yes | on.com/en-us, "Cloudsurfer 2 Wide" 3MF3102 |
| Boston 13, EVO SL | wide sizes yes -> not confirmed | none on adidas.com/us (search index); Fleet Feet sells D only |
| Pegasus Premium, Vaporfly 4 | wide sizes yes -> not confirmed; prices 210 -> 220 and 260 -> 270 | nike.com, both product pages |
| Glycerin Max 2 | wide sizes yes -> no; foam named DNA TUNED | brooksrunning.com/en_us, product page 110479: Medium only |
| Speedcross 6 | wide sizes no -> yes; price 140 -> 150; source page replaced (404) | salomon.com/en-us, LG9212 and LG9372 |
| Speedgoat 6 | wide sizes not confirmed -> yes | hoka.com/en/us lists "Speedgoat 6 Wide" (search index); often sold out |
| Clifton 11 | weight 258 -> 283 | hoka.com 9.97 oz (search index), Fleet Feet 10 oz |
| Clifton 10 | price 150 -> 155 | hoka.com (search index); Fleet Feet's sale prices are 20% and 25% off 155 |
| Ride 19 | price 140 -> 145 | saucony.com/en, product page 60823M |
| Guide 19 | weight 275 -> 278; foam height 35/29 -> 39/33 mm, so cushion 7 -> 8 by the rule above | saucony.com/en/buyers-guide |
| Kinvara 16 | weight 198 -> 206; foam height 29/25 -> 28/24 mm | saucony.com/en/buyers-guide |
| Endorphin Pro 5 | weight 206 -> 212 | saucony.com/en/buyers-guide |
| Glycerin 23 | weight 303 -> 301 | brooksrunning.com/en_us, product page 110476 |
| EVO SL 2 (hidden) | price 160 -> 150 | adidas news, Fleet Feet |
| Novablast 5, 6 | list prices 150 and 155 added next to the launch prices 140 and 150 | asics.com/us (search index), Fleet Feet |
| Ghost 17, Vaporfly 3, Alphafly 3, 1080 v14, Kinvara 15 | dead source links replaced or marked as removed | Brooks UK and Nike Canada still show theirs |

**Newer models that are on sale but not in our data** (no verified Amazon listing, so no page): Alphafly 4, Glycerin Max 3, Adrenaline GTS 26, EVO SL 2, Gel-Nimbus 29, Cloudsurfer 3; Bondi 10 from 14 January 2027. They are named in the `successor` note of the older shoe, which now also shows on its shoe page and next to a quiz result.

Seen, **not** changed: Nike's US 10 weights (the quiz keeps its own scale); the Pegasus 41 list price of $145 (Nike's US page is gone, Fleet Feet asks up to $140); 1 mm of foam height on the Novablast 4 and 6 and other weights and heights for the Boston 13 and EVO SL at Fleet Feet (the maker's figure stays); the story `public/stories/59-running-shoes/`, which is dated 23 Dec 2026 and keeps the data its numbers were counted from.

**The ten pairs added, with US searches a month (Google Ads, Nov 2026):** Bondi 9 / Clifton 10 1,600 · Mach 6 / 7 880 · Pegasus 41 / 42 560 · Ghost 18 / Glycerin 23 480 · 1080 v14 / v15 390 · Ghost 17 / 18 320 · Boston 13 / EVO SL 260 to 320 · Novablast 5 / 6 210 · Vaporfly 4 / Alphafly 3 170 · Kayano 32 / 33 140.

**Left out on purpose:** Adrenaline GTS 25 / 24 (1,000) and Nimbus 27 / 28 (140), because the older shoe is not in the data and needs a verified Amazon listing first; EVO SL / EVO SL EXO, because our own review already answers it (the EVO SL pages link to it).

**Adding a pair:** both shoes must be buyable, both need a record in `shoe-facts.ts`, and two versions of one shoe need an `update` note with what the maker changed. `src/lib/comparison-answer.test.ts` checks the rest.

## Limits worth knowing

* An Amazon ASIN is a **colour and size**, not a model. Stock on that exact variation can change; the listing page still lets the buyer pick another size or colour. `status` shows which ones are out of stock right now.
* Amazon's API returns one photo size (500 px). Larger sizes through the CDN return the same file, so the PDF trims the white margin instead (`trimWhitespace` in `pdf-generator.ts`).
* RunRepeat is a cross-check, not an authority. It can lag a brand's own page by a few weeks, and two of its figures were wrong on inspection (a 5 g and a 10 g "weight" were parse errors and are rejected by the 150-420 g sanity range).
* The build's sitemap is derived from the same data: the richer catalog adds a Budget category page, an Altra brand page and a few comparison and result pages, and drops two result pages whose top picks no longer differ. Nothing is submitted anywhere by the build.
