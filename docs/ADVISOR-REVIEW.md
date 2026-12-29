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

| Metric across 288,000 profiles | Live baseline | Candidate | Candidate with simulated choice |
| --- | ---: | ---: | ---: |
| No match | 0 | 115,824 | 115,824 |
| One close candidate | 50,856 | 46,096 | 49,156 |
| Ten or more close candidates | 95,484 | 53,302 | 27,374 |
| Total close candidates | 2,613,196 | 1,458,506 | 860,493 |
| Shortlists containing a constraint violation | 223,129 | 0 | Not measured |
| At least three distinct picks | 287,856 | 108,201 | Not measured |
| Duplicate IDs within a shortlist | 0 | 0 | Not measured |

The violation check covers **every displayed pick**, including above-budget alternatives that the old system disclosed. It requires the requested role, the exact selected price bands, wide support when requested, explicit track support and both road and trail tags for mixed terrain. It does not measure clinical suitability or in-store availability. The raw difference is heavily influenced by rejecting old fallbacks. There is a significant coverage cost.

Of 115,824 empty cases, 57,024 were mixed, 54,720 track, 2,880 road and 1,200 trail. Only one active model carries both road and trail tags. Five carry a track tag. Verify more use and terrain evidence before expanding eligibility. Each surface has 72,000 synthetic profiles. Those proportions do not describe traffic.

Both versions made a recommendation in 172,176 cases. They agreed on the first shoe in 114,224 (66.34%). At least one possible earlier generation appeared in 50,558 candidate shortlists. 96,874 profiles received a single optional question. The last column assumes the runner always picks the first offered preference. This illustrates the effect of extra information. Skipping preserves the ties. There are no conversion, revenue, safety or injury-outcome estimates.

For reproduction, use Node 22. Run `node scripts/catalog/story-replay.mjs` for the archived interactive. Run `node --import tsx scripts/replay.mts before.ids` against the source in the rollback commit using the new replay script. Then run `node --import tsx scripts/replay.mts after.ids before.ids` in the candidate checkout. The ID files are temporary and contain synthetic output only.

## Product evidence

The inventory includes 218 stored model rows across 18 brands, with 206 eligible and 12 pending. No row was deleted. There are 35 family-number leads. These require review and do not establish replacement or stock. Of the 206, 19 have at least one dated manufacturer field in this schema, including 16 carried over from the deployed comparison research. The other 187 explicitly show unknown manufacturer verification. All 218 still have some missing fields. No live merchant offer is active.

- [ASICS GEL-NIMBUS 28 US](https://www.asics.com/us/en-us/gel-nimbus-28/p/ANA_1011C127-001.html) lists 281 g and 8 mm. [The GEL-NIMBUS 29 announcement](https://corp.asics.com/en/press/article/comfort-that-moves-body-and-mind-asics-launches-the-new-gel-nimbustm-29-shoe) identifies FF LUXE PLUS. The [Austrian listing](https://www.asics.com/at/en-at/gel-nimbus-29/p/1011C302-002.html) lists an 8 mm drop with inconsistent gram and ounce labels. Its weight is withheld. The announcement is visible independently of retail eligibility.
- [On Brazil](https://www.on.com/en-br/products/cloudflyer-5-3me3001/mens) lists the men's Cloudflyer 5 at 9 mm and 320 g. The unsupported stack highlight was removed.
- [New Balance US](https://www.newbalance.com/pd/fresh-foam-x-880v15/M880V15-48603.html) lists the 880v15 at 299 g and 6 mm. [Australia](https://www.newbalance.com.au/pd/880v16/M880V16_RU-FTW-851413.html?dwvar_M880V16__RU-FTW-851413_style=M88049P) and [Singapore](https://www.newbalance.com.sg/men/shoes/M880V16_RU-FTW-851413.html?dwvar_M880V16__RU-FTW-851413_style=M88049P) list men's 880v16 M88049P at 309 g. The two regional rows are informational. Only exact chart rows in the supported US and Australian men's 880 charts produce a starting size.

Offline checks linked the 206 cached titles, ASINs, tagged US destinations and matching image IDs. Seven titles need special review for width, GTS, Woven or unisex labeling. The personalized US shopping links exclude width-specific and Woven editions. Selecting another market suppresses US purchase links in the shortlist, saved email and PDF. These checks do not confirm the current destination, availability, tag ownership or rights to republish each image. No external marketplace API was used.

## Local verification

The Node 22 production build emitted the landing page and 298 other pages. It kept 80 canonical URLs in the sitemap. The output validation, TypeScript, catalog validation and offline weekly review passed. The full automated suite passed 405 tests in 37 files. The signed-out Chrome tests passed at 375 and 1,440 CSS pixels with remote calls blocked. They exercised the quiz, optional preference, fit form, comparison, PDF, local garage reload, no-consent tracking guard, simulated email and health stop. The desktop test kept the Australian profile selected through export. The mobile test cleared the US profile. These are emulated viewports on one browser.

| Local preview asset | SHA-256 |
| --- | --- |
| Entry | `85d57a3b7e921b0cf313421c957ae838020f860c9c5e418881082fc2639a8fce` |
| Shoe database | `4b94daf1b0776940e204c5120dda8034924c56ce28f51d14f9b46bcf37a661f6` |

The landing site still served the original entry hash at the last check. The upstream main branch still pointed to the revision above. A real device test, a real email and an authenticated production preview are outside this local verification.

## Release gates

Review the data exceptions and the loss of track and mixed-terrain coverage with the owner. Confirm the Amazon US tag, exact variant and image permissions independently before enabling publication. No recurring manufacturer or merchant access is currently approved. The weekly workflow is local, with an empty permission list and no automatic publication. A real feed requires permission and a verified free allowance. The production analytics property and revenue remain unverified.

Use `npm ci`, `npm run typecheck`, `node scripts/check-catalog.mjs`, `npm test` and `npm run build`. Run the repository's browser test against the local Vite preview with `node scripts/mobile-check.mjs http://127.0.0.1:4179/`. It uses fresh Chrome contexts, blocks remote traffic, and mocks the email endpoint. A signed-out local check cannot certify the production Worker, third-party network responses, real email delivery or analytics reports.

Obtain owner approval for the specific candidate and target Worker before releasing. Verify the deployed entry and chunk hashes, canonical pages, redirects, result and stop flows, shopping destinations, consent, garage and PDF on the live prefix after release. Roll back to the recorded Worker version on a mismatch.
