# RunMatch for GearUpToFit

Run the quiz, shoe wear checker, report PDF and email handler from one Worker with bundled assets. No hosted database, model calls or account login. PDF creation runs in the browser. The wear API processes a request without saving it. The form remembers shoes and preferences in browser storage.

## Local production preview

Run npm ci, npm test and npm run build. Use npx wrangler dev and visit /shoe-finder/ or /shoe-finder/wear/. Vite alone serves the front end only. See [deployment](docs/DEPLOYMENT.md) for email setup.

## POST /shoe-finder/api/check

Example JSON

    {
      "OUTPUT_MODE": "json",
      "USER_TELEMETRY_JSON": {
        "unit": "km",
        "weekly_distance": 35,
        "primary_surface": "road",
        "shoes": [{"model":"Daily trainer","logged_distance":490,"wear_class":"eva_daily"}],
        "preferences":{"use":"daily","budget_max":135,"wide":false}
      },
      "AFFILIATE_CATALOG_JSON": []
    }

Use chat for plain text or json for automation. Omit OUTPUT_MODE for the UI envelope. Either JSON field accepts parsed data or a serialized JSON string. Telemetry uses the normalized shoe records above, including copied Strava or Garmin totals. There is no live device access. Direct fields take precedence. For estimates supply purchase_date (YYYY-MM-DD) and weekly_distance instead of logged_distance. Optional upcoming_race.date uses the same date format. Set clinical_symptoms for sharp, worsening or persistent pain and wear_linked_discomfort on a specific shoe for new pair-linked discomfort.

Omitting the catalog selects the packaged snapshot in cloudflare/wear/catalog.json. An explicit empty list disables product picks. For external feeds use that schema with verified set to true, a positive USD price, numeric drop_mm and weight_g, and a tagged Amazon US product URL. The caller must verify feed accuracy. No live price or stock lookup. Confirm merchant terms and current prices before publication. Thresholds, race windows and foam adjustments are planning heuristics. Alert flags are response fields and do not schedule mail.
