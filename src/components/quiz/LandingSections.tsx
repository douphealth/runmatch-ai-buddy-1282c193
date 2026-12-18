/**
 * Everything on the landing page below the hero: top picks, who it is for,
 * saved matches, methodology, and the category / comparison / brand hubs.
 *
 * Loaded as its own chunk (React.lazy in QuizHero) because it needs the shoe
 * database, the scoring weights and the comparison list, none of which the
 * hero or the quiz questions need. The build pre-renders it into the HTML, so
 * visitors and crawlers see it straight away; React picks it up once loaded.
 */
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import SEOContent from '@/components/SEOContent';
import MethodologyTeaser from '@/components/conversion/MethodologyTeaser';
import SavedMatches from '@/components/SavedMatches';
import TopPicks from '@/components/quiz/TopPicks';
import { getAllComparisons } from '@/lib/comparisons';
import { BRANDS } from '@/lib/brands';

const ComparisonHub = () => {
  const comparisons = getAllComparisons();
  return (
    <section className="relative z-10 px-4 md:px-8 py-14 bg-background border-t border-border/40">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-2xl md:text-3xl font-display font-bold mb-2">Head-to-head comparisons</h2>
        <p className="text-muted-foreground mb-6">Spec-by-spec breakdowns of popular shoe matchups, with who should think twice about each.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {comparisons.map(c => (
            <a key={c.slug} href={`/shoe-finder/compare/${c.slug}/`} className="group rounded-xl p-5 bg-card/40 border border-border/60 hover:border-primary/40 hover:bg-card/60 transition-all">
              <div className="flex items-center justify-between mb-1.5">
                <h3 className="font-semibold group-hover:text-primary transition text-sm">
                  {c.a.brand} {c.a.model} <span className="text-primary">vs</span> {c.b.brand} {c.b.model}
                </h3>
                <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition flex-shrink-0 ml-2" />
              </div>
              {c.pair.angle && <p className="text-xs text-muted-foreground">{c.pair.angle}</p>}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};

/**
 * Lets the browser skip layout and paint of a section until it is about to scroll into view
 * (content-visibility: auto). The markup stays in the pre-rendered HTML for crawlers; the first paint
 * and the browser taking over the page no longer pay for the whole long landing page up front.
 * `estimate` is a placeholder height (px) used until the section has been drawn once.
 */
const Offscreen = ({ estimate, children }: { estimate: number; children: ReactNode }) => (
  <div style={{ contentVisibility: 'auto', containIntrinsicSize: `auto ${estimate}px` }}>{children}</div>
);

const LandingSections = () => (
  <>
    {/* Something to buy right away for visitors who do not start the quiz */}
    <Offscreen estimate={1200}>
      <TopPicks />
    </Offscreen>

    {/* Who this is for — audience segmentation directly under the hero */}
    <Offscreen estimate={700}>
      <section className="relative z-10 px-4 md:px-8 py-14 md:py-16 bg-background border-t border-border/40">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-display font-bold mb-3">Who should use this running shoe finder?</h2>
          <p className="text-muted-foreground mb-6 text-sm md:text-base">
            RunMatch AI is built for everyday runners and walkers who want a clearer, less overwhelming way to pick shoes.
          </p>
          <ul className="grid sm:grid-cols-2 gap-3">
            {[
              'Beginner runners choosing their first real running shoes.',
              'Road runners comparing neutral, stability, max-cushion and tempo shoes.',
              'Walkers and runners who want one comfortable daily shoe.',
              'Runners with wide feet, heel slip, toe pressure, arch discomfort or recurring blisters.',
              'Trail, gravel and mixed-surface runners choosing between road and trail shoes.',
              'Runners who feel overwhelmed by brand hype, influencer lists and confusing shoe categories.',
            ].map((item) => (
              <li
                key={item}
                className="flex gap-3 rounded-xl p-4 bg-card/40 border border-border/60 hover:border-primary/40 transition-all"
              >
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" aria-hidden="true" />
                <span className="text-sm md:text-base text-foreground/90 leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </Offscreen>

    {/* Recall: returning runners see their saved matches first */}
    <SavedMatches />

    {/* How shoes are ranked: real numbers from the engine, not invented reviews */}
    <Offscreen estimate={700}>
      <section className="relative z-10 px-4 md:px-8 py-14 md:py-20 bg-gradient-to-b from-background to-background/95">
        <div className="max-w-4xl mx-auto">
          <MethodologyTeaser />
        </div>
      </section>
    </Offscreen>

    {/* Programmatic SEO: category hub for internal linking + indexability */}
    <Offscreen estimate={700}>
      <section className="relative z-10 px-4 md:px-8 py-14 bg-background border-t border-border/40">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-display font-bold mb-2">Browse by category</h2>
          <p className="text-muted-foreground mb-6">Or explore our shoe guides by type of run.</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { slug: 'daily-trainer', label: 'Daily Trainers', desc: 'Workhorse shoes for everyday miles' },
              { slug: 'marathon', label: 'Marathon Shoes', desc: 'Carbon-plated race-day picks' },
              { slug: 'trail', label: 'Trail Shoes', desc: 'Grip, protection, terrain-ready' },
              { slug: 'stability', label: 'Stability Shoes', desc: 'For overpronation & flat feet' },
              { slug: 'max-cushion', label: 'Max-Cushion Shoes', desc: 'Plush rides, joint protection' },
              { slug: 'budget', label: 'Under $120', desc: 'Best value picks' },
            ].map(c => (
              <a key={c.slug} href={`/shoe-finder/best-running-shoes/${c.slug}/`} className="group rounded-xl p-5 bg-card/40 border border-border/60 hover:border-primary/40 hover:bg-card/60 transition-all">
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="font-semibold group-hover:text-primary transition">{c.label}</h3>
                  <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition" />
                </div>
                <p className="text-sm text-muted-foreground">{c.desc}</p>
              </a>
            ))}
          </div>
        </div>
      </section>
    </Offscreen>

    {/* Programmatic SEO: head-to-head comparison hub */}
    <Offscreen estimate={900}>
      <ComparisonHub />
    </Offscreen>

    {/* Programmatic SEO: brand hub */}
    <Offscreen estimate={700}>
      <section className="relative z-10 px-4 md:px-8 py-14 bg-background border-t border-border/40">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-display font-bold mb-2">Shop by brand</h2>
          <p className="text-muted-foreground mb-6">Every shoe in our database, grouped by brand.</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {BRANDS.map(b => (
              <a
                key={b.slug}
                href={`/shoe-finder/best-running-shoes/brand/${b.slug}/`}
                className="group rounded-xl p-4 bg-card/40 border border-border/60 hover:border-primary/40 hover:bg-card/60 transition-all text-center"
              >
                <div className="font-semibold group-hover:text-primary transition">{b.name}</div>
                {b.signature && <div className="text-[10px] text-muted-foreground mt-1 line-clamp-2">{b.signature}</div>}
              </a>
            ))}
          </div>
        </div>
      </section>
    </Offscreen>

    <Offscreen estimate={1500}>
      <SEOContent />
    </Offscreen>
  </>
);

export default LandingSections;
