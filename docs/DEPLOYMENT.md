# Deployment, topology and analytics

## How the pieces fit

```
Visitor / Googlebot
   │  https://gearuptofit.com/shoe-finder/…
   ▼
Cloudflare (gearuptofit.com zone)
   │  route: gearuptofit.com/shoe-finder*   →  Worker  (cloudflare/worker.js)
   ▼
Origin = the app build            (RUNMATCH_ORIGIN variable on the Worker)
   ├─ today:   https://runmatch-ai-buddy.lovable.app       (Lovable hosting)
   └─ planned: the Cloudflare Pages deployment of this repo (.github/workflows/deploy-cloudflare-pages.yml)
```

WordPress serves everything else on gearuptofit.com. The app is only ever reached through the Worker, so **the Worker decides robots policy and status codes**, not the origin.

### What the Worker does (and why you must deploy this version)

1. **Real 404s.** A single-page-app host answers every unknown URL with `200` and the landing page (a "soft 404"). `npm run build` writes `route-manifest.json`; the Worker uses it to answer unknown URLs with status 404, the app shell and `X-Robots-Tag: noindex`. If the manifest cannot be fetched the Worker **fails open** (everything passes through).
2. **Drops the origin's `X-Robots-Tag`.** Cloudflare Pages adds `X-Robots-Tag: noindex` to every `*.pages.dev` *preview/branch* hostname (for example `runmatch.gearup-flow-master.pages.dev`, which is how that URL showed `noindex` when I checked). If the Worker is pointed at such an origin and forwards that header, **the whole public tool would be deindexed.** The Worker now removes it and sets its own policy.
3. `?d=` (personalised result) links get `noindex, follow`.
4. **Cache policy.** HTML, the fixed-name entry bundle (`assets/index.js`, `assets/index.css`), `sw.js` and the web manifest are always revalidated; hashed chunks and photos are cached. Without this, a publish can be hidden for hours (or a year, for a visitor's browser) behind a stale copy, and visitors see the previous build or a mix of old and new files.
5. **No Lovable overlay.** The Lovable host writes an "Edit with Lovable" badge into every page it serves: an `<aside id="lovable-badge">` with its styles and a small script, plus a `~flock.js` script. The Worker never requests or delivers `~flock.js` and removes the `<aside>` from the HTML; `src/index.css` hides the badge for visits straight to the Lovable address. (Lovable's own switch for this is in the project's settings.)
6. **A one-minute cache key towards the origin.** The origin host's CDN keeps its copy of `/` and `/assets/index.js` (fixed names) for a day while it revalidates, and a Worker's request to that host is served from the same cache, so after a publish the public URL kept returning the previous build for hours; purging the gearuptofit.com zone cannot reach that copy. The Worker therefore asks the origin for HTML, the entry files, `robots.txt` and `sitemap.xml` with `?_rm=<minute>`, so a publish shows up within a minute with no purge. Hashed chunks and photos are not touched.
7. **Older builds: lazy-chunk paths.** Builds before the `experimental.renderBuiltUrl` setting in `vite.config.ts` wrote lazy-chunk preload URLs as `/assets/...`; under `/shoe-finder/` those hit WordPress (404) and broke the PDF download. For such a bundle the Worker puts the prefix in front (`patchEntryBundle`, header `x-runmatch-patched: preload-prefix`). A current build uses relative URLs and passes through untouched.

**Live Worker:** `gearuptofit-runmatch-repo` (account papalexios@gmail.com), route `gearuptofit.com/shoe-finder*`. Deployed from this file on 19 Dec 2026 (commit cb193df; earlier on 18 Dec and 2 Oct 2026) through the Cloudflare API (`PUT /accounts/<id>/workers/scripts/gearuptofit-runmatch-repo`, multipart, metadata `main_module: worker.js`, `compatibility_date: 2026-09-21`, `keep_bindings: [secret_text, plain_text]`); routes `gearuptofit.com/shoe-finder` and `gearuptofit.com/shoe-finder/*`, workers.dev off. The version it replaced is saved as `cloudflare/archive/gearuptofit-runmatch-repo.before-2026-12-18.js` (older: `…before-2026-10-02.js`); to roll back, upload that file the same way (or paste it in the dashboard). **Edit this file, not the dashboard:** the 18 Dec deploy found a dashboard-only edit (the Amazon tag rewrite to `papalex-gutf-20`) that a deploy from the repo would have undone; it now lives here as `fixAffiliateTag`. Every response carries `x-runmatch-manifest: fresh|cached|http-<status>|…` which says whether the Worker could load `route-manifest.json`; if it says `http-404` the Worker is failing open (everything passes through, no real 404s), which usually means the origin has not finished publishing.

Deploy: Cloudflare dashboard → Workers & Pages → the RunMatch worker → Edit code → paste `cloudflare/worker.js` → Deploy. (Or `wrangler deploy`.) Add a plain-text variable `RUNMATCH_ORIGIN` if the origin is not the default. Then verify:

```bash
curl -sI https://gearuptofit.com/shoe-finder/this-does-not-exist/ | head -5      # expect HTTP 404 + x-robots-tag: noindex
curl -sI https://gearuptofit.com/shoe-finder/results/neutral-10k-road-neutral/ | head -8   # expect 200, NO x-robots-tag
```

**Email sign-up (since 18 Dec 2026).** Both email forms post to the Worker at `POST /shoe-finder/api/subscribe`; the Supabase `brevo-subscribe` function is no longer used (its project stopped resolving). The Worker needs one secret: dashboard → the RunMatch worker → *Settings → Variables and Secrets → Add → Secret*, name `BREVO_API_KEY`, value = a Brevo API key (Brevo → *SMTP & API → API keys*); set on 18 Dec 2026. Same lists (3 RunMatch, 4 exit popup, 5 blog) and contact attributes as before. **Emails (since 19 Dec 2026):** every sign-up gets one email, built in `worker.js` (no Brevo template, so later template edits in Brevo cannot change it) and sent from `info@gearuptofit.com`. A sign-up from a results page gets *Your RunMatch report*: the top 3 with Amazon links (rebuilt from the ASIN with `papalex-gutf-20`), a link back to the results and a *Download my PDF report* link (`?pdf=1`, which shows a one-tap download banner). Any other form gets the short running-shoe guide with a link to the quiz. Both are sent on every sign-up, repeats included (the per-IP limit caps abuse), and only checked values reach them (letters-only first name, shoe names with no dots/slashes/colons, our own result paths). Brevo templates 2–8 are the BodyRecomp series since 13 May 2026; the Worker no longer uses any template. No tips series is sent: list members only get what you send them from Brevo. Only `gearuptofit.com`, `www.gearuptofit.com` and `*.lovable.app` / `*.lovableproject.com` pages may call it. Check after deploying (no contact is created, the email is invalid on purpose):

```bash
curl -s -X POST https://gearuptofit.com/shoe-finder/api/subscribe -H 'origin: https://gearuptofit.com' -H 'content-type: application/json' -d '{"email":"not-an-email","source":"quiz_gate","consent":true}'
# {"error":"Invalid email"}                -> deployed, key set
# {"error":"Email service not configured"} -> deployed, BREVO_API_KEY missing
# HTML or a 404                            -> the new worker.js is not deployed yet
```

The Day 2–21 drip emails were sent by the Supabase `marketing-drip-dispatcher` cron (also using templates 3–8, now BodyRecomp), so they stop with Supabase. The forms promise a "7-day running tips" series: build it as a Brevo automation on list 3.

### Publishing the app build

The entry bundle and stylesheet keep the fixed URLs `/assets/index.js` and `/assets/index.css` **with no query string**. Do not add `?v=` to them: lazy chunks import the entry bundle by its plain URL and the browser keys modules by full URL, so a query string loads the entry twice (two copies of React, "Invalid hook call" on every lazy route). `npm run build` ends with `scripts/check-dist.mjs`, which fails the build if the entry URLs get a query string, if lazy-chunk URLs are root-absolute, or if `route-manifest.json`, `sitemap.xml` or `robots.txt` are missing. Freshness after a publish is the Worker's job (items 4 and 6 above).

To test a build the way the public site serves it, serve `dist/` under a `/shoe-finder/` prefix and count requests outside the prefix; the PDF download (a lazy chunk) is the quickest end-to-end probe.

**After every publish:** in Cloudflare, *Caching → Configuration → Purge Cache → Custom purge* for `gearuptofit.com/shoe-finder/` (prefix), or *Purge Everything* if unsure. Deploy the current `cloudflare/worker.js` first so the cache rules above are in place; after that a purge is rarely needed. The old service worker is retired by `public/sw.js` (it clears its caches and unregisters itself), so returning visitors pick up the new build on their next visit.

- **Lovable hosting:** pushing to `main` updates the Lovable project; the published site only changes when you click **Publish** in Lovable. The pages the crawlers see are the prerendered files from `npm run build` (Lovable runs the `build` script).
- **Cloudflare Pages (GitHub Action):** pushes to `main` build and deploy to the Pages project `runmatch-ai-buddy-1282c193`. It needs the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The Action now runs `npm test` before deploying.
- `public/_headers` sets `noindex` for the raw Pages hostnames and sane cache headers. `public/_redirects` maps legacy URLs.

### Search Console / Bing checklist (after the deploy)

1. Submit `https://gearuptofit.com/shoe-finder/sitemap.xml` (only indexable URLs; `lastmod` only changes when content does).
2. Optional but recommended: add `Sitemap: https://gearuptofit.com/shoe-finder/sitemap.xml` to the WordPress `robots.txt` (crawlers only honour `robots.txt` at the domain root; today it lists only the Yoast index).
3. URL-inspect `/shoe-finder/results/overpronation-half-marathon-road-neutral/` and `/shoe-finder/methodology/`; view the rendered HTML and confirm the content and canonical.
4. Expect the `noindex,follow` pages (thin shoe/brand/comparison pages, sibling result pages that canonicalise to a representative) to show as "Excluded" in Search Console. That is intended.

## Analytics

The app loads gtag.js itself (production host `gearuptofit.com` only; never on previews/localhost; respects Global Privacy Control and Do Not Track) and reports to GA4 property `G-8T5PRFG3LE`, the same property your main site's GTM container reports to. Previously events were pushed to a `dataLayer` that nothing read.

| Event | When | Key parameters |
| --- | --- | --- |
| `page_view` | every route change | `page_path`, `page_location` (the `?d=` payload is stripped) |
| `quiz_view` / `quiz_start` | landing seen / quiz started | |
| `quiz_step` | each answered step | `step_id`, `step_number`, `value` (injury answers are reduced to `reported`/`none`) |
| `quiz_complete` | last step | `slug`, `duration_ms`, `used_current_shoe` |
| `result_view` | result shown | `slug`, `primary_shoe`, `match_percent`, `personalized`, `has_injury_notice` |
| `affiliate_click` | any Amazon link | `shoe`, `shoe_id`, `merchant`, `position`, `placement`, `slot`, `result_slug`, `match_percent` |
| `email_capture` | email form submitted | `source` (`quiz_gate`, `inline_results_card`, `exit_popup`), `marketing_consent` |
| `pdf_download` | PDF generated | `slug`, `category` |

**One-time GA4 setup (Admin):**

1. *Events* → mark `affiliate_click` and `email_capture` as **key events** (optionally `pdf_download`).
2. *Custom definitions* → create **event-scoped** dimensions for: `shoe`, `merchant`, `position`, `placement`, `slot`, `step_id`, `step_number`, `source`, `result_slug`. (Parameters only appear in reports once registered.)
3. *Explore → Funnel exploration*, steps: `quiz_view` → `quiz_start` → `quiz_step` (`step_number` = 9) → `quiz_complete` → `result_view` → `affiliate_click`. Turn on "Show elapsed time" and break down by `device category` and `personalized`.
4. A drop between `quiz_start` and `quiz_step` N tells you which question loses people; `step_number` 10 is the optional "current shoe" step.

Health data: injury names are never sent to GA. Do not add them later.

## Merging the open Stripe branch (`fix/stripe-premium-e2e-20260929`)

This work is based on `main` and is deliberately compatible: the `/results/:slug` route and the `_redirects` alias line are identical to the Stripe branch's, so those hunks merge cleanly. Expect small textual conflicts in `src/lib/analytics.ts` (add its three `pro*` events to the `track` object), `src/pages/RunMatchResult.tsx` (keep both the Pro card and the new notices), `src/pages/Index.tsx` and `cloudflare/worker.js` (take this version and keep its `RUNMATCH_ORIGIN` binding; this worker already supports it). **Before** deploying the Stripe worker origin change, make sure this worker's `X-Robots-Tag` handling is live (see above).
