/**
 * Headline numbers about the shoe database, as plain constants, so the landing
 * page can show them without downloading the database (about 300 KB with its
 * Amazon caches). src/lib/shoe-stats.test.ts fails the test run if they drift
 * from shoe-database.ts: update them whenever shoes are added or removed.
 */
export const SHOE_COUNT = 206;
export const BRAND_COUNT = 18;
