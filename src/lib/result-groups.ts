/**
 * Groups canonical result pages that answer nearly the same search.
 *
 * Publishing each profile as its own indexed page creates near-duplicate ("doorway") content that competes with
 * itself. Every group has ONE representative that is indexed and listed in the sitemap; its siblings remain fully
 * usable pages but declare the representative as their canonical URL.
 *
 * The groups are pinned in result-canonicals.ts, so a change in weights or shoes cannot move URLs by accident.
 */
import { CANONICAL_SLUGS } from './canonical-slugs';
import { RESULT_CANONICALS } from './result-canonicals';

const repOf = new Map<string, string>();
for (const [rep, siblings] of Object.entries(RESULT_CANONICALS)) for (const slug of [rep, ...siblings]) repOf.set(slug, rep);
const reps = Object.keys(RESULT_CANONICALS).sort((a, b) => CANONICAL_SLUGS.indexOf(a) - CANONICAL_SLUGS.indexOf(b));

/** The slug whose page should be treated as canonical for `slug` (itself when it is a representative or unknown). */
export const getResultRepresentative = (slug: string): string => repOf.get(slug.toLowerCase()) ?? slug;

/** Slugs that are indexed and listed in the sitemap. */
export const getRepresentativeSlugs = (): string[] => reps;

export const isRepresentativeSlug = (slug: string): boolean => getResultRepresentative(slug) === slug && repOf.has(slug.toLowerCase());
