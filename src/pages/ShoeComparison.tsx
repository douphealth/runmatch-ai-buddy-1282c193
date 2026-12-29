import Shop from '@/components/results/Shop';
import { getPriceTier } from '@/lib/price-tier';
import { useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowRight, Sparkles, ChevronRight, Scale } from 'lucide-react';
import { getComparison } from '@/lib/comparisons';
import { COMPARISON_TABLE_NOTE, comparisonAnswer, comparisonFaqs, relatedComparisons, type AnswerLine, type AnswerLink } from '@/lib/comparison-answer';
import { weightOf, withConfirmedWidth } from '@/lib/shoe-facts';
import type { Shoe } from '@/lib/shoe-database';
import { getAmazonLinkForShoe } from '@/lib/amazon-link';
import { comparisonSeo } from '@/lib/entity-seo';
import { getNewerVersion } from '@/lib/shoe-insights';
import SeoHead from '@/components/SeoHead';
import PageFooter from '@/components/PageFooter';
import JumpLink from '@/components/JumpLink';
import NotFound from '@/pages/NotFound';
import ShoeImage from '@/components/results/ShoeImage';
import AffiliateDisclosure from '@/components/results/AffiliateDisclosure';
import TrustBar from '@/components/conversion/TrustBar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { track } from '@/lib/analytics';
import { useTopOnArrival } from '@/lib/use-top-on-arrival';
import { cn } from '@/lib/utils';

const tier = (p: number) => (p < 110 ? 'Budget' : p < 160 ? 'Mid-range' : p < 220 ? 'Premium' : 'Super-premium');

/** Same words as the pre-rendered HTML: both are built by comparison-answer.ts (see buildComparisonPage in prerender-seo.ts). */
const ShoeComparison = () => {
  const { slug } = useParams<{ slug: string }>();
  const data = useMemo(() => (slug ? getComparison(slug) : null), [slug]);

  useEffect(() => {
    if (data) track.ctaClick('comparison_view', data.slug);
  }, [data]);
  useTopOnArrival(data);

  const related = useMemo(() => (data ? relatedComparisons(data) : []), [data]);

  if (!data) return <NotFound />;
  const { a, b } = data;
  const answer = comparisonAnswer(data);

  return (
    <main id="main-content" className="min-h-screen bg-background text-foreground">
      <SeoHead seo={comparisonSeo(data)} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="container mx-auto px-4 pt-6 text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link to="/" className="-my-3.5 inline-block py-3.5 hover:text-foreground transition">Shoe Finder</Link></li>
          <li aria-hidden="true"><ChevronRight className="w-3.5 h-3.5" /></li>
          <li><span>Compare</span></li>
          <li aria-hidden="true"><ChevronRight className="w-3.5 h-3.5" /></li>
          <li className="text-foreground font-medium" aria-current="page">{data.h1}</li>
        </ol>
      </nav>

      {/* Hero: the answer first, then both buy buttons */}
      <section className="container mx-auto px-4 pt-8 pb-10">
        <div className="max-w-3xl">
          <Badge className="mb-4 bg-primary/10 text-primary border-primary/20">
            <Scale className="w-3.5 h-3.5 mr-1.5" /> Side-by-side · 2026
          </Badge>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-display font-bold tracking-tight mb-5">
            {a.brand} {a.model} <span className="text-primary">vs</span> {b.brand} {b.model}
          </h1>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-primary mb-2">The short answer</h2>
          <div className="space-y-3 mb-6">
            {answer.short.map((t, i) => (
              <p key={t} className={i === 0 ? 'text-lg md:text-xl font-medium leading-relaxed' : 'text-base md:text-lg text-muted-foreground leading-relaxed'}>{t}</p>
            ))}
          </div>
          <p className="text-sm font-semibold mb-2">Check price and sizes on Amazon</p>
          <AffiliateDisclosure variant="compact" />
          <div className="mt-3 grid sm:grid-cols-2 gap-3">
            <BuyButton shoe={a} position={1} />
            <BuyButton shoe={b} position={2} />
          </div>
          {answer.notes.length > 0 && (
            <ul className="mt-5 space-y-1.5 text-sm text-warning">
              {answer.notes.map(n => <li key={n.text}><Line line={n} /></li>)}
            </ul>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/">
              <Button size="lg" variant="outline">
                Find your match <Sparkles className="ml-2 w-4 h-4" />
              </Button>
            </Link>
            <JumpLink to="table"><Button size="lg" variant="outline">Jump to table ↓</Button></JumpLink>
          </div>
        </div>
        <div className="mt-8"><TrustBar variant="compact" /></div>
      </section>

      {/* Cards */}
      <section className="container mx-auto px-4 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[a, b].map((s) => {
            const newer = getNewerVersion(s);
            return (
              <article
                key={s.id}
                className="rounded-2xl border border-border/60 bg-card/40 backdrop-blur p-6 hover:border-primary/40 transition"
              >
                <div className="flex items-start justify-between mb-3">
                  <Badge variant="outline" className="text-xs uppercase">{s.category}</Badge>
                  <span className="text-sm font-semibold text-primary" title="Launch MSRP, not a live price">{getPriceTier(s.priceUSD).range}</span>
                </div>
                <ShoeImage brand={s.brand} model={s.model} imageURL={s.imageURL} amazonASIN={s.amazonASIN} size="lg" interactive={false} />
                <h2 className="mt-4 text-2xl font-display font-bold leading-tight">
                  <Link to={`/shoes/${s.id}/`} className="-my-2 inline-block py-2 hover:text-primary transition">{s.brand} {s.model}</Link>
                </h2>
                <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wide">{tier(s.priceUSD)} · {weightOf(s).grams}g · {s.dropMM}mm drop</p>
                {newer && (
                  <p className="mt-2 text-xs text-warning">
                    Compare with the {newer.brand} {newer.model}. Check which versions are available in your market.
                  </p>
                )}
                <ul className="mt-4 space-y-1.5 text-sm text-muted-foreground">
                  {s.highlights.slice(0, 3).map(h => <li key={h}>• {h}</li>)}
                </ul>
                <Shop shoe={withConfirmedWidth(s)} placement="ShoeComparison"/>
              </article>
            );
          })}
        </div>
      </section>

      {/* What changed, what did not, how it should feel */}
      <section className="container mx-auto px-4 pb-14">
        <div className="max-w-3xl space-y-10">
          <Points title={answer.differentTitle} items={answer.different} />
          {answer.same.length > 0 && <Points title="What stays the same" items={answer.same} />}
          <Points title="How that should feel" items={answer.feel} />
        </div>
      </section>

      {/* Spec table */}
      <section id="table" className="container mx-auto px-4 pb-14">
        <h2 className="text-2xl md:text-3xl font-display font-bold mb-6">Side by side</h2>
        <div className="overflow-x-auto rounded-2xl border border-border/60 bg-card/40">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left">
              <tr>
                <th scope="col" className="p-3 sm:p-4 font-semibold">Spec</th>
                <th scope="col" className="p-3 sm:p-4 font-semibold">{a.brand} {a.model}</th>
                <th scope="col" className="p-3 sm:p-4 font-semibold">{b.brand} {b.model}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {answer.rows.map(r => (
                <tr key={r.label}>
                  <th scope="row" className="p-3 sm:p-4 font-medium text-left align-top">{r.label}</th>
                  <td className={cn('p-3 sm:p-4 align-top', r.win === 'a' && 'text-primary font-semibold')}>{r.a}{r.win === 'a' && ' ✓'}</td>
                  <td className={cn('p-3 sm:p-4 align-top', r.win === 'b' && 'text-primary font-semibold')}>{r.b}{r.win === 'b' && ' ✓'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
          {COMPARISON_TABLE_NOTE} Sources:{' '}
          {answer.sources.map((s, i) => (
            <span key={s.label}>
              {i > 0 && ', '}
              {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="underline hover:text-primary transition">{s.label}</a> : s.label}
              {s.note && ` (${s.note})`}
            </span>
          ))}.
        </p>
      </section>

      {/* Who should buy neither */}
      {answer.neither.length > 0 && (
        <section className="container mx-auto px-4 pb-14">
          <div className="max-w-3xl">
            <h2 className="text-2xl md:text-3xl font-display font-bold mb-4">Skip both if</h2>
            <ul className="space-y-3">
              {answer.neither.map(n => (
                <li key={n.text} className="p-4 rounded-xl bg-card/40 border border-border/60 text-muted-foreground leading-relaxed"><Line line={n} /></li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* FAQ: the same questions as in the page's FAQ data */}
      <section className="container mx-auto px-4 pb-14">
        <div className="max-w-3xl">
          <h2 className="text-2xl md:text-3xl font-display font-bold mb-4">Frequently asked questions</h2>
          <div className="space-y-3">
            {comparisonFaqs(data).map(f => (
              <div key={f.question} className="p-4 rounded-xl bg-card/40 border border-border/60">
                <h3 className="font-semibold mb-1.5">{f.question}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{f.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Our own reviews */}
      {answer.reviews.length > 0 && (
        <section className="container mx-auto px-4 pb-16">
          <h2 className="text-xl font-semibold mb-4">Read more before you buy</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {answer.reviews.map(r => (
              <a key={r.to} href={r.to} onClick={() => track.reviewClick({ placement: 'comparison', url: r.to })} className="p-4 rounded-xl bg-card/40 border border-border/60 hover:border-primary/40 transition text-sm font-medium">
                {r.label}
              </a>
            ))}
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="container mx-auto px-4 pb-20">
        <div className="max-w-3xl mx-auto text-center rounded-3xl p-10 bg-gradient-to-br from-primary/15 via-primary/5 to-transparent border border-primary/20">
          <Sparkles className="w-10 h-10 text-primary mx-auto mb-4" />
          <h2 className="text-3xl md:text-4xl font-display font-bold mb-3">Still not sure?</h2>
          <p className="text-muted-foreground mb-6 text-lg">Take the free quiz: one clear pair to try first, and why. 10 questions · about a minute.</p>
          <Link to="/">
            <Button size="lg" className="bg-primary hover:bg-primary/90 shadow-lg shadow-primary/20">
              Start the quiz <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Related comparisons */}
      <section className="container mx-auto px-4 pb-16">
        <h2 className="text-xl font-semibold mb-4">Related comparisons</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {related.map(c => (
            <Link key={c.slug} to={`/compare/${c.slug}/`} className="p-4 rounded-xl bg-card/40 border border-border/60 hover:border-primary/40 transition text-sm">
              <span className="font-medium">{c.a.brand} {c.a.model}</span>
              <span className="text-muted-foreground"> vs </span>
              <span className="font-medium">{c.b.brand} {c.b.model}</span>
            </Link>
          ))}
        </div>
      </section>

      <PageFooter />
    </main>
  );
};

/** The same button as on the shoe cards, named after the shoe because two stand side by side. */
const BuyButton = ({ shoe, position }: { shoe: Shoe; position: number }) => {
  const url = getAmazonLinkForShoe(shoe.id, shoe.brand, shoe.model, shoe.amazonASIN);
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer sponsored"
      aria-label={`${shoe.brand} ${shoe.model} on Amazon (affiliate link, opens in a new tab)`}
      onClick={() => track.affiliateClick({ shoeId: shoe.id, brand: shoe.brand, model: shoe.model, placement: 'comparison-short-answer', position })}
      className="flex min-h-14 items-center justify-center rounded-xl bg-primary px-5 text-center text-base font-bold text-primary-foreground hover:bg-primary/90"
    >
      {shoe.brand} {shoe.model}
    </a>
  );
};

const Points = ({ title, items }: { title: string; items: string[] }) => (
  <div>
    <h2 className="text-2xl md:text-3xl font-display font-bold mb-4">{title}</h2>
    <ul className="space-y-2 list-disc pl-5 text-muted-foreground leading-relaxed marker:text-primary">
      {items.map(t => <li key={t}>{t}</li>)}
    </ul>
  </div>
);

const TextLink = ({ link }: { link: AnswerLink }) =>
  /^https?:/.test(link.to)
    ? <a href={link.to} className="underline hover:text-primary transition">{link.label}</a>
    : <Link to={`/${link.to}/`} className="underline hover:text-primary transition">{link.label}</Link>;

const Line = ({ line }: { line: AnswerLine }) => <>{line.text}{line.link && <>{' '}<TextLink link={line.link} /></>}</>;

export default ShoeComparison;
