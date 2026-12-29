# Release RunMatch

Build with npm ci and npm run build. Preview with npx wrangler dev at /shoe-finder/. The root wrangler.jsonc bundles dist and cloudflare/worker.js. Check the target Worker name and existing route before deploying. Run npx wrangler deploy --dry-run to check packaging. Route only gearuptofit.com/shoe-finder* to the Worker. Keep WordPress on other routes.

The existing Pages pipeline can alternatively serve dist with functions/api. For proxy deployments without ASSETS, set RUNMATCH_ORIGIN to the actual Pages origin. Ensure the route Worker is bundled with its wear modules. Publishing Pages alone does not update the production route Worker, so the main branch workflow publishes both. Its CLOUDFLARE_API_TOKEN secret needs Cloudflare Pages (edit) and Workers Scripts (edit) on the account, and Workers Routes (edit) on the gearuptofit.com zone.

## Email

Set BREVO_API_KEY as a Worker secret. Verify sender info@gearuptofit.com, lists 3, 4 and 5, and contact attributes in Brevo. Production result links point to gearuptofit.com/shoe-finder/. Test with a consenting inbox on the production route. Check the report download, merchant destinations, mobile rendering and plain-text alternative. No provider credentials are needed to run tests or generate a PDF.

Before switching traffic check /shoe-finder/, /shoe-finder/wear/, /shoe-finder/api/catalog, a quiz result and the PDF. Retain the previous Worker version for rollback.

## Production settings

Use VITE_SITE_URL for the canonical app root (default https://gearuptofit.com/shoe-finder/) and optionally VITE_EMAIL_WEBHOOK_URL for a public JSON POST endpoint. Do not place API keys in either client variable. Custom endpoints must handle both delivery and reminder scheduling. The default Worker uses the existing BREVO_API_KEY and the REMINDERS Durable Object with a single alarm per email. New requests replace that address's reminder. It estimates 500 km from the date of signup and weekly mileage.

Run node scripts/check-catalog.mjs, npm run typecheck, npm test and npm run build. Run node scripts/mobile-check.mjs http://127.0.0.1:8895/shoe-finder/ with a local Worker and Chrome installed. The browser check intercepts email submissions. Every push to main that passes these checks publishes the runmatch branch of gearup-flow-master, then the bundled gearuptofit-runmatch-repo Worker, and confirms that gearuptofit.com/shoe-finder serves the new build. To undo a release run npx wrangler rollback, then revert the commit on main, or the next push publishes it again.
