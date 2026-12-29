import Shop from '@/components/results/Shop';
import { getPriceTier } from '@/lib/price-tier';
import { useEffect, useMemo } from 'react';
import { useParams, Link, Navigate } from 'react-router-dom';
import {
  ArrowRight, ExternalLink, CheckCircle, ChevronRight, Sparkles,
  Gauge, Scale, Ruler, MapPin, Tag, Award, Footprints, AlertTriangle,
} from 'lucide-react';
import {
  getShoeById, getAlternatives, getSameBrand, getRelatedComparisons, describeUseCase,
} from '@/lib/shoe-detail';
import { resolveShoeId } from '@/lib/shoe-database';
import { getAmazonLinkForShoe, getAmazonListingNote } from '@/lib/amazon-link';
import BrandBuyButton from '@/components/results/BrandBuyButton';
import KitPicks from '@/components/results/KitPicks';
import { selectGearForShoe } from '@/lib/gear-catalog';
import { shoeSeo, shoeFaqs } from '@/lib/entity-seo';
import { BRANDS } from '@/lib/brands';
import { getNewerVersion, getWatchOuts } from '@/lib/shoe-insights';
import { getManufacturerSourceURL } from '@/lib/shoe-sources';
import { factsFor, hasWide, weightOf, withConfirmedWidth } from '@/lib/shoe-facts';
import SeoHead from '@/components/SeoHead';
import PageFooter from '@/components/PageFooter';
import NotFound from '@/pages/NotFound';
import ShoeImage from '@/components/results/ShoeImage';
import AffiliateDisclosure from '@/components/results/AffiliateDisclosure';
import TrustBar from '@/components/conversion/TrustBar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { track } from '@/lib/analytics';
import { useTopOnArrival } from '@/lib/use-top-on-arrival';

const ShoeDetail = () => {
  const { id } = useParams<{ id: string }>();
  const shoe = id ? getShoeById(id) : undefined;

  useEffect(() => {
    if (shoe) track.ctaClick('shoe_view', shoe.id);
  }, [shoe]);
  useTopOnArrival(shoe);

  const alternatives = useMemo(() => (shoe ? getAlternatives(shoe, 4) : []), [shoe]);
  const sameBrand = useMemo(() => (shoe ? getSameBrand(shoe, 4) : []), [shoe]);
  const comparisons = useMemo(() => (shoe ? getRelatedComparisons(shoe.id) : []), [shoe]);

  if (id && resolveShoeId(id) !== id) return <Navigate to={`/shoes/${resolveShoeId(id)}`} replace />;
  if (!shoe) return <NotFound />;

  const useCase = describeUseCase(shoe);
  const amazonUrl = getAmazonLinkForShoe(shoe.id, shoe.brand, shoe.model, shoe.amazonASIN);
  const faqs = shoeFaqs(shoe, useCase);
  const watchOuts = getWatchOuts(shoe, undefined, 4);
  const newer = getNewerVersion(shoe);
  const wide = hasWide(shoe);
  const facts = factsFor(shoe);
  const next = newer ? undefined : facts?.successor;
  const reads = [...(facts?.review ? [{ label: `${shoe.brand} ${shoe.model} review`, url: facts.review }] : []), ...(facts?.alsoRead ? [facts.alsoRead] : [])];

  const specs: { icon: typeof Gauge; label: string; value: string }[] = [
    { icon: Scale, label: 'Weight', value: `${weightOf(shoe).grams} g (${weightOf(shoe).size.replace("men's ", '')})` },
    { icon: Ruler, label: 'Drop', value: `${shoe.dropMM}mm` },
    { icon: Gauge, label: 'Cushion', value: `${shoe.cushioning}/10` },
    { icon: MapPin, label: 'Terrain', value: shoe.terrain.join(' / ') },
    { icon: Tag, label: 'MSRP', value: getPriceTier(shoe.priceUSD).range },
    { icon: Footprints, label: 'Support listed', value: shoe.pronation.join(', ') },
  ];

  // Only ten brands have a page of their own; a link for the others ended on "page not found".
  const brandDef = BRANDS.find((b) => b.name.toLowerCase() === shoe.brand.toLowerCase());
  const brandPage = brandDef && `/best-running-shoes/brand/${brandDef.slug}/`;

  return (
    <main id="main-content" className="min-h-screen bg-background text-foreground">
      <SeoHead seo={shoeSeo(shoe, useCase)} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="container mx-auto px-4 pt-6 text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link to="/" className="-my-3.5 inline-block py-3.5 hover:text-foreground transition">Shoe Finder</Link></li>
          <li aria-hidden="true"><ChevronRight className="w-3.5 h-3.5" /></li>
          <li>{brandPage ? <Link to={brandPage} className="-my-3.5 inline-block py-3.5 hover:text-foreground transition">{shoe.brand}</Link> : shoe.brand}</li>
          <li aria-hidden="true"><ChevronRight className="w-3.5 h-3.5" /></li>
          <li className="text-foreground font-medium" aria-current="page">{shoe.model}</li>
        </ol>
      </nav>

      {/* Hero */}
      <section className="container mx-auto px-4 pt-6 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
          <div className="min-w-0">
            <Badge className="mb-3 bg-primary/10 text-primary border-primary/20">
              <Sparkles className="w-3.5 h-3.5 mr-1.5" />
              {shoe.year} model{newer ? ' · older model' : ''}
            </Badge>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-display font-bold tracking-tight mb-3">
              {shoe.brand} {shoe.model}
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground leading-relaxed mb-5">
              {useCase}. {shoe.highlights.join(' · ')}.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
              {specs.map(s => (
                <div key={s.label} className="rounded-xl border border-border/60 bg-card/40 p-3 min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                    <s.icon className="w-3 h-3" /> {s.label}
                  </div>
                  <div className="text-sm font-semibold capitalize">{s.value}</div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 mb-4">
              <Shop shoe={withConfirmedWidth(shoe)} placement="shoe-detail-hero"/>
              <Link to="/">
                <Button size="lg" variant="outline">Find your perfect match <ArrowRight className="ml-2 w-4 h-4" /></Button>
              </Link>
            </div>
            <AffiliateDisclosure />
            <div className="mt-6"><TrustBar variant="compact" /></div>
          </div>

          <div className="relative">
            <div className="rounded-3xl border border-border/60 bg-card/40 backdrop-blur p-6">
              <ShoeImage brand={shoe.brand} model={shoe.model} imageURL={shoe.imageURL} amazonASIN={shoe.amazonASIN} size="lg" interactive={false} />
            </div>
            <a
              href={getManufacturerSourceURL(shoe)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition"
            >
              {shoe.sourceURL
                ? `Manufacturer spec page · checked ${shoe.lastVerified ?? 'recently'}`
                : `Specs compiled by us. Confirm on the ${shoe.brand} site`}
              <ExternalLink className="w-3 h-3" />
            </a>
            {newer && (
              <p className="mt-3 flex items-start gap-2 text-sm text-warning">
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>
                  Older model. The newer{' '}
                  <Link to={`/shoes/${newer.id}/`} className="underline font-medium">{newer.brand} {newer.model}</Link>{' '}
                  has replaced it, so sizes of this one may be hard to find.
                </span>
              </p>
            )}
            {next && (
              <p className="mt-3 flex items-start gap-2 text-sm text-warning">
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>
                  Newer model. {next.text}.
                  {next.review && <>{' '}<a href={next.review} className="underline font-medium">Read our review</a></>}
                </span>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Highlights / who it's for */}
      <section className="container mx-auto px-4 pb-16">
        <div className="grid md:grid-cols-2 gap-6 max-w-5xl">
          <div className="rounded-2xl border border-border/60 bg-card/40 p-6">
            <h2 className="text-xl font-bold mb-3 flex items-center gap-2"><Award className="w-5 h-5 text-primary" /> Highlights</h2>
            <ul className="space-y-2">
              {shoe.highlights.map(h => (
                <li key={h} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <CheckCircle className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" /> <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-border/60 bg-card/40 p-6">
            <h2 className="text-xl font-bold mb-3">Who it's for</h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Best distances:</strong> {shoe.bestDistances.join(', ')}</li>
              <li><strong className="text-foreground">Use cases:</strong> {shoe.bestFor.join(', ')}</li>
              {reads.length > 0 && (
                <li>
                  <strong className="text-foreground">Read more:</strong>{' '}
                  {reads.map((r, i) => (
                    <span key={r.url}>{i > 0 && ', '}<a href={r.url} className="underline hover:text-primary transition">{r.label}</a></span>
                  ))}
                </li>
              )}
              <li><strong className="text-foreground">Width options:</strong> {wide ? 'Standard + Wide' : wide === null ? 'Standard. We could not confirm a wide version' : 'Standard only'}</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-border/60 bg-card/40 p-6 md:col-span-2">
            <h2 className="text-xl font-bold mb-3">Who should think twice</h2>
            <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-5">
              {(watchOuts.length > 0 ? watchOuts : ['Nothing stands out in the specs we track, but fit is personal, so try it on if you can.']).map(w => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Gear that goes with this shoe (verified Amazon listings) */}
      <section className="container mx-auto px-4 pb-16">
        <div className="max-w-5xl">
          <KitPicks
            items={selectGearForShoe(shoe)}
            placement="shoe_detail_kit"
            title={`Gear for your ${shoe.model}`}
            subtitle="What runners who buy this kind of shoe usually need next."
          />
        </div>
      </section>

      {/* Related comparisons */}
      {comparisons.length > 0 && (
        <section className="container mx-auto px-4 pb-16">
          <h2 className="text-2xl md:text-3xl font-display font-bold mb-5">Head-to-head comparisons</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {comparisons.map(c => {
              const other = getShoeById(c.otherId);
              if (!other) return null;
              return (
                <Link
                  key={c.slug}
                  to={`/compare/${c.slug}/`}
                  className="group rounded-xl p-4 bg-card/40 border border-border/60 hover:border-primary/40 hover:bg-card/60 transition-all"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <h3 className="font-semibold text-sm group-hover:text-primary transition">
                      vs {other.brand} {other.model}
                    </h3>
                    <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition" />
                  </div>
                  {c.angle && <p className="text-xs text-muted-foreground">{c.angle}</p>}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Alternatives */}
      {alternatives.length > 0 && (
        <section className="container mx-auto px-4 pb-16">
          <h2 className="text-2xl md:text-3xl font-display font-bold mb-5">Alternatives to consider</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {alternatives.map(s => (
              <Link
                key={s.id}
                to={`/shoes/${s.id}/`}
                className="group rounded-2xl border border-border/60 bg-card/40 p-4 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all"
              >
                <ShoeImage brand={s.brand} model={s.model} imageURL={s.imageURL} amazonASIN={s.amazonASIN} size="sm" interactive={false} />
                <div className="mt-3 font-semibold group-hover:text-primary transition text-sm">{s.brand} {s.model}</div>
                <div className="text-xs text-muted-foreground">{s.weightGrams}g · {s.dropMM}mm · {getPriceTier(s.priceUSD).range}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* More from same brand */}
      {sameBrand.length > 0 && (
        <section className="container mx-auto px-4 pb-16">
          <h2 className="text-xl md:text-2xl font-display font-bold mb-4">More from {shoe.brand}</h2>
          <div className="flex flex-wrap gap-2">
            {sameBrand.map(s => (
              <Link
                key={s.id}
                to={`/shoes/${s.id}/`}
                className="inline-flex min-h-11 items-center px-4 rounded-full bg-card/40 border border-border/60 hover:border-primary/40 text-sm transition"
              >
                {s.model}
              </Link>
            ))}
            {brandPage && (
              <Link
                to={brandPage}
                className="inline-flex min-h-11 items-center px-4 rounded-full bg-primary/10 border border-primary/30 text-primary text-sm hover:bg-primary/20 transition"
              >
                See all {shoe.brand} →
              </Link>
            )}
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="container mx-auto px-4 pb-16">
        <div className="max-w-3xl">
          <h2 className="text-2xl md:text-3xl font-display font-bold mb-6">{shoe.brand} {shoe.model} FAQ</h2>
          <Accordion type="single" collapsible className="space-y-2">
            {faqs.map((f, i) => (
              <AccordionItem key={i} value={`q-${i}`} className="border border-border/60 rounded-lg px-4 bg-card/40">
                <AccordionTrigger className="text-left font-medium hover:no-underline">{f.question}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed">{f.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* Final CTA */}
      <section className="container mx-auto px-4 pb-20">
        <div className="max-w-3xl mx-auto text-center rounded-3xl p-10 bg-gradient-to-br from-primary/15 via-primary/5 to-transparent border border-primary/20">
          <h2 className="text-3xl md:text-4xl font-display font-bold mb-3">Is the {shoe.model} right for you?</h2>
          <p className="text-muted-foreground mb-6 text-lg">Take the free quiz: one clear pair to try first, and why. 10 questions · about a minute.</p>
          <Link to="/">
            <Button size="lg" className="bg-primary hover:bg-primary/90 shadow-lg shadow-primary/20">
              Find my perfect match <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </Link>
        </div>
      </section>

      <PageFooter />
    </main>
  );
};

export default ShoeDetail;
