# Release RunMatch

Build with npm ci and npm run build. Preview with npx wrangler dev at /shoe-finder/. The root wrangler.jsonc bundles dist and cloudflare/worker.js. Check the target Worker name and existing route before deploying. Run npx wrangler deploy --dry-run to check packaging. Route only gearuptofit.com/shoe-finder* to the Worker. Keep WordPress on other routes.

The existing Pages pipeline can alternatively serve dist with functions/api. For proxy deployments without ASSETS, set RUNMATCH_ORIGIN to the actual Pages origin. Ensure the route Worker is bundled with its wear modules. Publishing Pages alone does not update the production route Worker.

## Email

Set BREVO_API_KEY as a Worker secret. Verify sender info@gearuptofit.com, lists 3, 4 and 5, and contact attributes in Brevo. Production result links point to gearuptofit.com/shoe-finder/. Test with a consenting inbox on the production route. Check the report download, merchant destinations, mobile rendering and plain-text alternative. No provider credentials are needed to run tests or generate a PDF.

Before switching traffic check /shoe-finder/, /shoe-finder/wear/, /shoe-finder/api/catalog, a quiz result and the PDF. Retain the previous Worker version for rollback.
