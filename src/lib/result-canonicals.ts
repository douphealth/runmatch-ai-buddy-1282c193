/**
 * Which results page is the canonical one for its near-identical siblings.
 *
 * Fixed on purpose. These pairs used to be recomputed from the scoring engine on every build, so any change to a
 * weight or a shoe silently changed canonical URLs and the sitemap. This is the grouping that was live on
 * 2026-12-22 (29 indexed results pages out of 45 canonical ones); edit it only as a deliberate SEO decision.
 */
export const RESULT_CANONICALS: Record<string, readonly string[]> = {
  'neutral-5k-road-neutral': ['neutral-10k-road-neutral', 'underpronation-5k-road-neutral', 'neutral-10k-road-flat'],
  'neutral-half-marathon-road-neutral': ['neutral-half-marathon-road-flat'],
  'neutral-marathon-road-neutral': ['neutral-marathon-road-flat'],
  'neutral-5k-trail-neutral': ['neutral-10k-trail-neutral', 'underpronation-10k-trail-neutral'],
  'neutral-half-marathon-trail-neutral': [],
  'neutral-marathon-trail-neutral': ['neutral-marathon-trail-high-arch'],
  'overpronation-5k-road-neutral': [],
  'overpronation-10k-road-neutral': ['overpronation-10k-road-flat', 'overpronation-mixed-mixed-neutral'],
  'overpronation-half-marathon-road-neutral': ['overpronation-half-marathon-road-flat'],
  'overpronation-marathon-road-neutral': ['overpronation-marathon-road-flat'],
  'underpronation-10k-road-neutral': [],
  'underpronation-half-marathon-road-neutral': [],
  'underpronation-marathon-road-neutral': [],
  'neutral-ultra-trail-neutral': ['overpronation-ultra-trail-neutral', 'neutral-ultra-trail-high-arch'],
  'neutral-mixed-mixed-neutral': ['neutral-mixed-mixed-flat'],
  'neutral-10k-road-high-arch': [],
  'neutral-half-marathon-road-high-arch': [],
  'neutral-marathon-road-high-arch': [],
  'neutral-10k-road-wide': [],
  'neutral-half-marathon-road-wide': [],
  'neutral-marathon-road-wide': [],
  'neutral-10k-trail-wide': [],
  'underpronation-marathon-road-high-arch': [],
  'underpronation-half-marathon-road-high-arch': [],
  'underpronation-10k-road-high-arch': [],
  'neutral-10k-trail-high-arch': [],
  'overpronation-marathon-road-wide': [],
  'neutral-5k-track-neutral': ['neutral-10k-track-neutral'],
  'neutral-5k-track-high-arch': [],
};
