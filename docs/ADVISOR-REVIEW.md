# Shoe Advisor preview review · 29 December 2026

**Release held.** No production writes, remote pushes, marketing sends, paid API calls or external deployments were made.

## Source and rollback

The public repository is [douphealth/runmatch-ai-buddy-1282c193](https://github.com/douphealth/runmatch-ai-buddy-1282c193). The working branch is `feature/shoe-advisor-evidence`, based on `d41bc43154ff72f5e3c3f1f7acd69e95a23a86ae`. The [Pages pipeline](https://github.com/douphealth/runmatch-ai-buddy-1282c193/actions/workflows/deploy-cloudflare-pages.yml) failed on that revision. Its last successful run used `2352f2c73fdba833ed007845e1c43a679a815da7`. The checkout was missing lockfile entries and a generated Supabase type module. The branch retains the newer integrations and restores clean installation and type checking. The browser build only exposes the site and email configuration it uses.

The Pages origin reproduced the older commit. The live route matched a separate local release source snapshot. It contained comparison improvements, the published simulation, navigation fixes and the shared Worker’s existing supplement handler. They are preserved together in local commit `793c0e7f105d69dcbe91f62847c79ed3900fcda2`. A clean Vite build of that source without the later environment additions reproduced the live entry and catalog chunk byte for byte.

| Asset | SHA-256 |
| --- | --- |
| Live entry | `52b54fcb70297342e7cb3faf185bfd06377e453355fb8f02c66c7842ae7fcfad` |
| Live shoe database | `a984f0bc12dd6adcec1c06475b7e1e224954bb4679c736f3e546fc2d2b68df8c` |
| Pages origin entry | `8f2316727c26c4aab287f62d6b1c68bae9cc364c2fc545b6c6f94e080c98d548` |

The repository config identifies the Worker as `gearuptofit-runmatch-repo`. The connected Cloudflare accounts did not expose the live zone and version. The hashes verify front-end mapping only. Before deployment, identify the active Worker version, route, bindings and rollback version in the owning account. Keep the current Worker version available for immediate rollback. A Pages push alone does not establish that the public route changed.

## Synthetic replay

The [December 23 interactive](https://gearuptofit.com/shoe-finder/stories/59-running-shoes/) contains a frozen roster. Running its own rules reproduced 47,580 single winners (16.52%) and the example with 59 close choices, 58 identical. The newer live catalog has different inputs. The comparison below uses the exact live code as the baseline.

| Metric across 288,000 profiles | Live baseline | Prior candidate (`a2735cb`) | Current candidate | Current with simulated choice |
| --- | ---: | ---: | ---: | ---: |
| No match (total) | 0 | 115,824 | 28,464 | 28,464 |
| — Road no match | 0 | 2,880 | 2,016 | 2,016 |
| — Trail no match | 0 | 1,200 | 1,200 | 1,200 |
| — Track no match | 0 | 54,720 | 2,016 | 2,016 |
| — Mixed (road + trail) no match | 0 | 57,024 | 23,232 | 23,232 |
| One close candidate | 50,856 | 46,096 | 61,480 | 69,268 |
| Ten or more close candidates | 95,484 | 53,302 | 74,332 | 31,748 |
| Total close candidates | 2,613,196 | 1,458,506 | 2,045,306 | 1,161,991 |
| Shortlists containing a constraint violation | 223,129 | 0 | 0 | Not measured |
| At least three distinct picks | 287,856 | 108,201 | 177,087 | Not measured |
| Duplicate IDs within a shortlist | 0 | 0 | 0 | Not measured |

The violation check covers **every displayed pick**, including above-budget alternatives that the old system disclosed. It requires the requested role, the exact selected price bands, wide support when requested, explicit track support and both road and trail tags for mixed terrain. It does not measure clinical suitability or in-store availability.

No-match profiles dropped **75.4%** overall (115,824 to 28,464) with **0 constraint violations**:

- **Track** empty cases fell **96.3%** (54,720 to 2,016, matching road's 2,016). Verified non-spike speed/race models (including newly added Brooks Draft XC Spikeless at $65 and Altra Escalante Racer 2 at $145) plus nimble smooth-outsole daily and stability trainers cover walking, easy, everyday, tempo and racing laps on synthetic tracks across all four launch-price bands and wide options, accompanied by an explicit non-spike notice. Remaining 2,016 empty track cases reflect real catalog boundaries (no sub-$100 tempo shoes, no wide sub-$100 racers, no wide $200+ tempo shoes).
- **Mixed (road + trail)** empty cases fell **59.3%** (57,024 to 23,232). Six existing road-to-trail models (`nike-pegasus-trail-5`, `topo-ultraventure-4`, `hoka-challenger-8`, `asics-gel-venture-11`, `on-cloudvista-2`, `nike-juniper-trail-3`) were verified and tagged for both `road` and `trail`, `shortlist.ts` now admits dual-surface `trail` models for everyday mixed use without polluting pure-road results, and five directly HTTP-200 verified road-to-trail models were added (`salomon-aero-blaze-4-grvl`, `salomon-aero-glide-4-grvl`, `merrell-morphlite`, `merrell-promorph` with wide sizes, `saucony-guide-tr` for stability). Every everyday mixed bucket under $200 (regular and wide) is now covered. Remaining 23,232 empty mixed cases are honest market/catalog gaps (no $200+ daily road-to-trail models, no sub-$100 or $150+ gravel racing/tempo models, and no wide gravel speed/race models).

Both live baseline and current candidate produced a recommendation in 259,536 cases and agreed on the first shoe in 118,562 (45.68%). At least one possible earlier generation appeared in 71,835 shortlists. 151,218 profiles received a single optional tie-narrowing question. The final column assumes the runner chooses the first offered preference; skipping preserves ties. There are no conversion, revenue, safety or injury-outcome estimates.

For reproduction, use Node 22. Run `node scripts/catalog/story-replay.mjs` for the archived interactive. Run `node --import tsx scripts/replay.mts before.ids` against the source in the rollback commit using the new replay script. Then run `node --import tsx scripts/replay.mts after3.ids before.ids` in the candidate checkout.

## Product evidence

The inventory now includes **225 stored model rows** across **18 brands**: **213 active** (206 original + 7 newly verified road-to-trail and track models) and **12 pending**. No row was deleted and `scripts/catalog/legacy-ids.json` remains frozen. Verified manufacturer evidence in `src/lib/verified-releases.ts` grew from 7 rows to **131 regional/announcement rows covering 126 unique models**, raising active models with dated direct manufacturer evidence from **19/206 (9.2%)** to **116/213 (54.5%)**. Unverified generation leads fell from 35 to **19** after confirming 14 generational predecessors directly from manufacturer pages and corporate press releases.

### Open manufacturer sources verified directly (HTTP 200, robots-respecting, checked 2026-12-29)

- **Brooks** (20 verified models incl. Draft XC Spikeless US and regional Divide 6 GB): confirmed 4E extra-wide options on US Ghost 18, Ghost Max 4 and Adrenaline GTS 25; corrected `brooks-launch-12` to standard width only (`110481.html`) and `252 g`, and `brooks-caldera-8` to `301 g`.
- **Nike** (19 verified models across US/CA/GB/AU incl. regional Streakfly 2 GB): confirmed exact Style SKUs, drops, US 10 / UK 9 sample weights, and `road to trail` on Pegasus Trail 5 (`DV3864-011`).
- **On** (16 verified models on `on.com` US/BR + `press.on-running.com`, incl. pending Cloudboom Strike LS `3UE3001` and announced Cloudsurfer 3): verified standard SKUs (avoiding `-ad` and `-distance` lifestyle/special editions), corrected `on-cloudflow-5` (`3MF1011`) from 6 mm / 269 g to **8 mm / 278 g**, `on-cloudrunner-3` (`3MG1007`) from 295 g to **311 g**, `on-cloudmonster-2` (`3ME1012`) from 290 g to **300 g**, and `on-cloudboom-strike-ls` from 4 mm to **5 mm**.
- **Altra** (15 verified models incl. Escalante Racer 2 and regional Outroad 3): verified stack heights, drops, US MSRPs via official storefront (`altra-lone-peak-9` $145, `altra-olympus-6` $185, `altra-superior-7` $140, `altra-vanish-carbon-2` $240).
- **ASICS Corporate Press** (`corp.asics.com`, 14 verified models incl. GEL-NIMBUS 28/29, GEL-CUMULUS 29 announcement, GEL-KAYANO 32/33, NOVABLAST 4/5/6, SUPERBLAST 3, SONICBLAST 2, METAFUJI TRAIL 2, METASPEED SKY/EDGE TOKYO, METASPEED SKY PARIS): retained Austrian GEL-NIMBUS 29 weight-conflict withholding.
- **Saucony** (12 verified models via `saucony.com/en/buyers-guide/` and US/CA PDPs incl. Guide TR and Endorphin Speed 6): corrected `saucony-endorphin-azura` (`60807M`) from $230 `race` to **$150 `speed`**, `saucony-endorphin-pro-5` (`60803M`) to **$240**, and verified Guide 19 US 4E extra-wide (`60840M`).
- **Puma** (8 verified models on `us.puma.com`): corrected `puma-velocity-nitro-3` (`377748`) drop from 10 mm to **8 mm** and `puma-deviate-nitro-4` (`312123`) weight to **250 g (UK 8)**.
- **Topo Athletic** (7 verified models on `topoathletic.com`): verified M9 sample weights (`topo-atmos-2` 281 g, `topo-ultraventure-4` 295 g) and `Road to Trail` on Ultraventure 4.
- **Mizuno** (7 verified models on `usa.mizuno.com`): updated `mizuno-wave-rebellion-pro-3` (`224 g`) and `mizuno-neo-vista-2` (`272 g`); withheld conflicting weight (`4.83 oz`) and stack (`34/31 mm` vs `12 mm` drop) on `mizuno-wave-inspire-21` with an explicit conflict note.
- **Salomon** (3 verified models on `salomon.com` US + GB): Speedcross 6 (`298 g` exact on GB), plus new Aero Glide 4 GRVL (`276 g`, `41/33 mm`, `$160`) and Aero Blaze 4 GRVL (`254 g`, `37/29 mm`, `$140`).
- **Merrell** (2 newly verified road-to-trail models on `merrell.com` US): Morphlite (`58734M`, `240 g`, `26.5/20 mm`, `$110`) and ProMorph (`60580M` + wide `60669M`, `266 g`, `6 mm`, `$160`; stack withheld due to `32.5 - 26.6 = 5.9 mm` vs `6 mm` rounding conflict).
- **NNormal** (1/1 verified on `nnormal.com` US with Crawl-delay respected): Kjerag 2 (`N1ZKGM2-008`, `214 g UK 7.5`, `26/20 mm`, `6 mm`, `$215`).

### Blocked manufacturer storefronts (no bypass attempted; queued for manual verification)

Seven manufacturer storefronts refused automated access on `2026-12-29` and are recorded in `BLOCKED_SOURCES` and `catalog-report/inventory.json`:

| Brand | Host | Observed response | Handling |
| --- | --- | --- | --- |
| Asics | `www.asics.com` | HTTP 403 | 14 models verified via open `corp.asics.com` press + prior US/AT records; remaining 17 queued |
| Hoka | `www.hoka.com` | Connection refused / blocked | Retained existing search-indexed `SHOE_FACTS` notes; all 20 queued |
| New Balance | `www.newbalance.com` | HTTP 403 (US/AU/SG) | Retained prior verified 880v15/v16 records; remaining 16 queued |
| Adidas | `www.adidas.com` | HTTP 403 (`news.adidas.com` 202 empty) | All 17 queued |
| Under Armour | `www.underarmour.com` | Anti-bot client challenge | Stopped immediately without bypass; all 6 queued |
| Inov-8 | `www.inov8.com` | HTTP 403 | 1 model queued |
| Li-Ning | `en.lining.com` | HTTP 403 | 1 model queued |

The 7 newly added active models carry no fabricated Amazon ASIN and no unpermitted hotlinked image: they render a branded studio frame, link to their verified manufacturer source page, show `"No verified offer for this selection. Check current price with the manufacturer."`, and remain `noindex,follow` out of `sitemap.xml`. The 206 Amazon-linked entries in `cloudflare/wear/catalog.json` remain strictly synchronized with `shoe-database.ts`.

## Local verification

The Node 22 production build emitted the landing page and **305 other pages**, keeping **80 canonical URLs** in `sitemap.xml`. Output validation (`check-dist.mjs`), TypeScript (`tsc --noEmit`), catalog validation (`validate-shoe-database.mjs` and `check-catalog.mjs`), image audit (`audit-shoe-images.mjs`) and offline catalog report passed. The full automated test suite passed **406/406 tests in 37 files**. Signed-out Chrome checks at 375 and 1,440 CSS pixels with remote traffic blocked passed across quiz, tie-choice, personal fit profile (US and AU), comparison, PDF, garage persistence, no-consent analytics guard, mocked consented email, health stop gate, plus dedicated mobile E2E checks for mixed-terrain tempo (`Salomon Aero Blaze 4 GRVL`), track easy wide (`Brooks Revel 9`, verifying non-spike notice), and track budget race (`Brooks Draft XC Spikeless`).

| Local preview asset | SHA-256 |
| --- | --- |
| Entry (`dist/assets/index.js`) | `2c6700242bcf62c221dec20a26ab3900d1d3b8ee4064f9035053b6e0b5e61714` |
| Shoe database chunk | `d247c642e2e466bf4d8967ff1cea5ab2e165e3c8f95c626a596a8c802a680541` |

## Release gates

Review the 97 remaining active models without direct storefront verification (primarily on the 7 blocked brand hosts plus discontinued models), the remaining 23,232 empty mixed-terrain niche profiles (mainly $200+ daily hybrids and wide/$150+ gravel racers), Amazon US tag ownership, image permissions, and the active Cloudflare Worker version/rollback before publishing.

Run `npm ci`, `npm run typecheck`, `node scripts/check-catalog.mjs`, `npm test`, `npm run build`, and `node scripts/mobile-check.mjs http://127.0.0.1:4179/`. Obtain explicit owner approval before any remote push or production release.
