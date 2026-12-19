import { track } from '@/lib/analytics';
import { assetPath } from '@/lib/asset-path';
import { useEffect, useMemo, useState, useCallback } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { decodeAnswers, answersFromSlug, QuizAnswers } from '@/lib/quiz-data';
import { generateRecommendation } from '@/lib/recommendation-engine';
import { scoreShoes, buildRotation } from '@/lib/scoring-engine';
import { getRecommendedArticles, getInjuryArticles, getToolLinks, getKitLinks } from '@/lib/article-links';
import { getDynamicFAQs } from '@/lib/dynamic-faqs';
import { getFitPriorities } from '@/lib/fit-priorities';
import { getSafetyNotice } from '@/lib/safety';
import { resultSeo } from '@/lib/page-seo';
import { getResultRepresentative } from '@/lib/result-groups';
import { isCanonicalSlug } from '@/lib/canonical-slugs';
import { appUrl } from '@/lib/site-config';
import { Helmet } from 'react-helmet-async';
import SeoHead from '@/components/SeoHead';
import SafetyNotice from '@/components/results/SafetyNotice';
import WhyBreakdown from '@/components/results/WhyBreakdown';

import ResultsLoadingScreen from '@/components/results/ResultsLoadingScreen';
import EmailGate, { hasSubscribed } from '@/components/EmailGate';
import type { ReportPayload } from '@/lib/subscribe';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import ShoeComparisonTable from '@/components/results/ShoeComparisonTable';
import AnimatedCounter from '@/components/results/AnimatedCounter';
import MatchScoreBadge from '@/components/results/MatchScoreBadge';
import ShoeImage from '@/components/results/ShoeImage';
import {
  ArrowLeft, ExternalLink, BookOpen, Star, RotateCcw, Target, Share2, Zap,
  ArrowRight, Shield, ShoppingCart, Award, TrendingUp, Heart, Wrench,
  MessageCircle, CheckCircle, Copy, Twitter, Facebook, Download, BarChart3,
  Gauge, Activity, Timer, ShieldCheck
} from 'lucide-react';
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer,
} from 'recharts';
import { toast } from 'sonner';

const fadeUp = {
  initial: { opacity: 0, y: 30 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-50px' },
};

import { getAmazonLinkForShoe, getAmazonListingNote } from '@/lib/amazon-link';
import { getPriceTier, SHOE_DATABASE_LAST_UPDATED_LABEL } from '@/lib/price-tier';
import { getBrandBuyLink, getManufacturerSourceURL } from '@/lib/shoe-sources';
import { selectGear } from '@/lib/gear-catalog';
import { ROTATION_STATEMENT_SHORT } from '@/lib/evidence';
import KitPicks from '@/components/results/KitPicks';
import AffiliateDisclosure from '@/components/results/AffiliateDisclosure';
import MedicalDisclaimer from '@/components/results/MedicalDisclaimer';
import ResearchSources from '@/components/results/ResearchSources';
import TrustBar from '@/components/conversion/TrustBar';
import MethodologyTeaser from '@/components/conversion/MethodologyTeaser';
import ExitIntent from '@/components/conversion/ExitIntent';
import InlineLeadCard from '@/components/conversion/InlineLeadCard';
import StickyTopMatchBanner from '@/components/results/StickyTopMatchBanner';
import WearCheckCard from '@/components/results/WearCheckCard';
import { saveMatch } from '@/lib/saved-matches';

// Resolves a verified direct /dp/ASIN Amazon link via SerpAPI cache,
// Amazon link builder returns only direct /dp/ product URLs; null means no
// verified Amazon product page, so the UI must not render an Amazon CTA.
const getAmazonProductLink = (id: string, brand: string, model: string, asin?: string | null) =>
  getAmazonLinkForShoe(id, brand, model, asin);

const RunMatchResult = () => {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const [copied, setCopied] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [pendingDownload, setPendingDownload] = useState(false);
  // 'download': pressed the PDF button (the report is the point, email optional). 'subscribe': the offer after a download.
  const [gateMode, setGateMode] = useState<'download' | 'subscribe'>('download');
  // Skip the simulated "AI analysis" loading screen when arriving without
  // ?d= (i.e. direct slug visit from search/social) so crawlers and shared
  // links land on real content immediately.
  const hasEncodedPayload = !!searchParams.get('d');
  const [isLoading, setIsLoading] = useState(hasEncodedPayload);

  const answers: QuizAnswers | null = useMemo(() => {
    const encoded = searchParams.get('d');
    if (encoded) {
      const decoded = decodeAnswers(encoded);
      if (decoded) return decoded;
    }
    // Fallback: reconstruct from slug so the page renders for crawlers and
    // direct visitors even when no ?d= payload is present.
    return answersFromSlug(slug);
  }, [searchParams, slug]);

  const recommendation = useMemo(() => {
    if (!answers) return null;
    return generateRecommendation(answers);
  }, [answers]);

  const rotation = useMemo(() => {
    if (!answers) return null;
    return buildRotation(answers);
  }, [answers]);

  const scoredAll = useMemo(() => (answers ? scoreShoes(answers) : []), [answers]);
  const topShoes = useMemo(() => scoredAll.slice(0, 5), [scoredAll]);
  // What the Worker emails back on sign-up: this results page and the top 3, #1 match first.
  const encodedAnswers = searchParams.get('d');
  const emailReport = useMemo<ReportPayload | undefined>(() => {
    if (!slug) return undefined;
    const first = rotation?.primary?.shoe;
    const shoes = [first, ...topShoes.map((t) => t.shoe)].filter((x): x is NonNullable<typeof x> => !!x);
    const seen = new Set<string>();
    const picks = shoes
      .filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)))
      .slice(0, 3)
      .map((x) => ({ name: `${x.brand} ${x.model}`, url: getAmazonProductLink(x.id, x.brand, x.model, x.amazonASIN) ?? undefined }));
    return { path: `/results/${slug}${encodedAnswers ? `?d=${encodeURIComponent(encodedAnswers)}` : ''}`, picks };
  }, [slug, encodedAnswers, rotation, topShoes]);
  // Arriving from the report email's "Download my PDF report" link.
  const fromEmailPdf = searchParams.get('pdf') === '1';

  const recommendedArticles = useMemo(() => answers ? getRecommendedArticles(answers) : [], [answers]);
  const injuryArticles = useMemo(() => answers ? getInjuryArticles(answers.injuries) : [], [answers]);
  const toolLinks = useMemo(() => answers ? getToolLinks(answers) : [], [answers]);
  const kitLinks = useMemo(() => getKitLinks(), []);
  const kitItems = useMemo(() => (answers ? selectGear(answers) : []), [answers]);
  const faqs = useMemo(() => answers ? getDynamicFAQs(answers) : [], [answers]);

  const radarData = useMemo(() => {
    if (!answers) return [];
    const cushionNeed = answers.weeklyMileage > 60 || ['marathon', 'ultra'].includes(answers.distance) ? 9 : answers.weeklyMileage > 30 ? 7 : 5;
    const speedFocus = ['race', 'tempo'].includes(answers.paceGoal) ? 9 : answers.paceGoal === 'moderate' ? 6 : 3;
    const distanceLevel = { '5k': 3, '10k': 5, 'half-marathon': 7, 'marathon': 9, 'ultra': 10, 'mixed': 6 }[answers.distance] || 5;
    const stabilityNeed = answers.pronation === 'overpronation' || answers.footType === 'flat' ? 9 : answers.pronation === 'underpronation' ? 4 : 3;
    const trailReady = answers.terrain === 'trail' ? 9 : answers.terrain === 'mixed' ? 6 : 2;
    const recoveryNeed = answers.injuries.length > 0 && !answers.injuries.includes('none') ? 8 : answers.weeklyMileage > 50 ? 6 : 3;
    return [
      { axis: 'Cushioning', value: cushionNeed },
      { axis: 'Speed', value: speedFocus },
      { axis: 'Distance', value: distanceLevel },
      { axis: 'Stability', value: stabilityNeed },
      { axis: 'Trail', value: trailReady },
      { axis: 'Recovery', value: recoveryNeed },
    ];
  }, [answers]);

  // Head tags + JSON-LD come from <SeoHead>, fed by the same PageSeo the
  // prerenderer uses. Personalised (?d=) links are noindex and canonical to the clean URL.
  const seo = useMemo(
    () => (slug && answers ? resultSeo(slug, answers, { personalized: hasEncodedPayload }) : null),
    [slug, answers, hasEncodedPayload],
  );

  const safety = useMemo(() => (answers ? getSafetyNotice(answers) : null), [answers]);

  // One result_view per result, once the brief transition has finished.
  useEffect(() => {
    if (isLoading || !slug || !rotation?.primary) return;
    track.resultView({
      slug,
      primaryShoe: `${rotation.primary.shoe.brand} ${rotation.primary.shoe.model}`,
      matchPercent: rotation.primary.matchPercent,
      category: rotation.primary.shoe.category,
      personalized: hasEncodedPayload,
      hasInjuryNotice: !!safety,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, slug, rotation?.primary?.shoe.id]);

  const handleShare = async () => {
    const url = window.location.href;
    const title = document.title || 'My RunMatch AI result';
    const recPrimary = rotation?.primary;
    const text = recPrimary?.shoe
      ? `My RunMatch AI pick: ${recPrimary.shoe.brand} ${recPrimary.shoe.model} — find yours free at GearUpToFit.`
      : 'I just found my perfect running shoe match with RunMatch AI!';

    // Prefer the native share sheet on mobile / supported browsers; fall
    // back to clipboard so desktop users still get a working share button.
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (typeof nav.share === 'function') {
      try {
        await nav.share({ title, text, url });
        return;
      } catch {
        /* user cancelled or share unsupported — fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success('Link copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy link');
    }
  };

  // Auto-save the most recent match so returning runners can recall it
  // from the home page without re-taking the quiz.
  useEffect(() => {
    const recPrimary = rotation?.primary;
    if (!slug || !recPrimary?.shoe) return;
    const kept = new URLSearchParams(searchParams);
    kept.delete('pdf');
    const savedQuery = kept.toString();
    saveMatch({
      slug,
      url: `/results/${slug}${savedQuery ? `?${savedQuery}` : ''}`,
      label: `${recPrimary.shoe.brand} ${recPrimary.shoe.model}`,
      subtitle: answers?.distance ? `${answers.distance.replace('-', ' ')} · ${answers.terrain ?? ''}`.trim() : undefined,
      matchPercent: typeof recPrimary.matchPercent === 'number' ? recPrimary.matchPercent : undefined,
    });
  }, [slug, rotation, answers, searchParams]);

  const runDownload = useCallback(async (email: 'given' | 'skipped' | 'returning' = 'skipped') => {
    if (!answers || !recommendation || !rotation) return;
    const toastId = toast.loading('Building your report with shoe photos...');
    try {
      const pdf = await (await import('@/lib/pdf-generator')).generateResultsPDF({
        answers,
        recommendation,
        rotation,
        radarData,
        topShoes,
        slug: slug ?? undefined,
      });
      if (slug) {
        track.pdfDownload({
          slug,
          category: rotation.primary?.shoe?.category,
          email,
        });
      }
      // Some browsers (in-app browsers, some iPhones) block or hide a download that starts on its own,
      // so the toast always offers the same file again on a tap.
      toast.success('Your RunMatch Report is ready', {
        id: toastId,
        description: `Saved as ${pdf.fileName}. Not in your downloads? Tap Open PDF.`,
        duration: 20000,
        action: { label: 'Open PDF', onClick: () => pdf.open() },
      });
      if (email === 'skipped' && !hasSubscribed()) {
        // A second, lower-pressure chance right after the visitor has what they came for.
        window.setTimeout(() => {
          toast('Want this report by email too?', {
            description: 'We send your top picks and a link to the PDF.',
            duration: 14000,
            action: { label: 'Email it to me', onClick: () => { setGateMode('subscribe'); setGateOpen(true); } },
          });
        }, 2500);
      }
    } catch (err) {
      console.error('[pdf] generation failed', err);
      toast.error('Could not build the report. Please try again.', { id: toastId });
    }
  }, [answers, recommendation, rotation, radarData, topShoes, slug]);

  const handleDownloadPDF = useCallback(() => {
    if (hasSubscribed()) { runDownload('returning'); return; }
    setGateMode('download');
    setPendingDownload(true);
    setGateOpen(true);
  }, [runDownload]);

  // Closing the dialog never blocks the report: the visitor asked for it, the email is only an offer.
  const handleGateClose = useCallback(() => {
    setGateOpen(false);
    if (pendingDownload) { setPendingDownload(false); runDownload('skipped'); }
  }, [pendingDownload, runDownload]);

  const handleGateUnlock = useCallback((subscribed: boolean) => {
    setGateOpen(false);
    if (pendingDownload) { setPendingDownload(false); runDownload(subscribed ? 'given' : 'skipped'); }
  }, [pendingDownload, runDownload]);

  // Social shares point at the clean result page (no personal answers in the URL).
  const publicResultUrl = slug
    ? appUrl(`results/${isCanonicalSlug(slug) ? getResultRepresentative(slug) : slug}`)
    : appUrl();

  const shareOnTwitter = () => {
    const text = `I just found my running shoe match! 🏃‍♂️ Try the free RunMatch AI quiz by @GearUpToFit:`;
    const quizUrl = publicResultUrl;
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(quizUrl)}`, '_blank');
  };

  const shareOnFacebook = () => {
    const quizUrl = publicResultUrl;
    window.open(`https://www.facebook.com/dialog/share?app_id=966242223397117&href=${encodeURIComponent(quizUrl)}&quote=${encodeURIComponent('I just found my perfect running shoe match! 🏃‍♂️ Take the free RunMatch AI quiz by GearUpToFit!')}`, '_blank');
  };

  const handleLoadingComplete = useCallback(() => setIsLoading(false), []);

  if (!answers || !recommendation) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-gradient-dark">
        <Helmet>
          <title>No results found | RunMatch AI</title>
          <meta name="robots" content="noindex,follow" />
        </Helmet>
        <div className="text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
            <Zap className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-3xl font-bold uppercase">No Results Found</h1>
          <p className="text-muted-foreground">Take the quiz to get your personalized shoe match.</p>
          <Link to="/">
            <Button className="bg-gradient-primary glow-primary font-bold uppercase tracking-wider px-8 h-12">Take the Quiz</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return <ResultsLoadingScreen onComplete={handleLoadingComplete} />;
  }

  const rec = recommendation;
  const primary = rotation?.primary;
  const primaryAmazonUrl = primary?.shoe
    ? getAmazonProductLink(primary.shoe.id, primary.shoe.brand, primary.shoe.model, primary.shoe.amazonASIN)
    : null;
  const primaryBrandLink = primary?.shoe ? getBrandBuyLink(primary.shoe) : null;
  const shoesAnalyzed = scoredAll.length;
  const topLabel = safety ? safety.topPickLabel : '#1 Match';

  // Descriptive result headline components — used in the H1 subtitle and
  // improve AEO/GEO extraction (labeled terrain + mileage tier).
  const mileageTier =
    answers.weeklyMileage <= 15 ? 'Beginner Weekly Mileage'
    : answers.weeklyMileage <= 30 ? 'Low Weekly Mileage'
    : answers.weeklyMileage <= 55 ? 'Moderate Weekly Mileage'
    : answers.weeklyMileage <= 80 ? 'High Weekly Mileage'
    : 'Marathon-Level Weekly Mileage';
  const terrainLabel =
    answers.terrain === 'road' ? 'Road Running'
    : answers.terrain === 'trail' ? 'Trail Running'
    : answers.terrain === 'track' ? 'Track & Speed Work'
    : answers.terrain === 'treadmill' ? 'Treadmill Running'
    : 'Mixed-Surface Running';
  const resultHeadline = `${rec.shoeProfile.category} for ${terrainLabel} and ${mileageTier}`;

  // Fit priority — derived from foot type, pronation, injury signals.
  // Rendered as discrete labeled data so both users and LLMs can extract it.
  const fitPriorities = getFitPriorities(answers);

  // Beginner-appropriate contextual link — only surfaced when the runner's
  // profile actually matches beginner intent, to avoid keyword stuffing.
  const showBeginnerGuide = answers.weeklyMileage <= 25 || answers.distance === '5k';

  return (
    <div className="min-h-screen pb-32 md:pb-28 bg-gradient-dark">
      {seo && <SeoHead seo={seo} />}
      {/* Header */}
      <header className="sticky top-0 z-20 glass-strong px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">New Match</span>
          </Link>
          <div className="flex items-center gap-2">
            <img
              src={assetPath('/images/gearuptofit-logo-64.webp')}
              alt="GearUpToFit"
              className="w-6 h-6 rounded object-contain"
              width={24}
              height={24}
            />
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-primary">RunMatch AI</span>
            <Button variant="ghost" size="icon" onClick={handleShare} title="Copy link" className="hover:bg-primary/10">
              {copied ? <CheckCircle className="w-4 h-4 text-primary" /> : <Share2 className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </header>

      {/* SECTION 1: Runner Profile Hero */}
      <div className="relative pt-6 md:pt-10 pb-2 px-4">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[200px]" />
          <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/3 rounded-full blur-[150px]" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="max-w-5xl mx-auto relative z-10"
        >
          <div className="text-center mb-5">
            <Badge className="mb-4 bg-primary/20 text-primary border-primary/30 text-xs uppercase tracking-[0.15em] px-4 py-1.5">
              {safety ? 'Comfort-first shortlist' : 'Analysis complete'}
            </Badge>
            <h1 className="text-3xl md:text-5xl font-bold uppercase tracking-tight mb-3 leading-[0.95]">
              {rec.shoeProfile.category}
            </h1>
            <p className="text-base md:text-xl font-semibold text-foreground/90 max-w-3xl mx-auto mb-3 leading-snug">
              Your Match: <span className="text-primary">{resultHeadline}</span>
            </p>
            <p className="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              {rec.shoeProfile.summary}
            </p>

          </div>

          {/* Pain / injury reported: cautious, professional-first notice */}
          {safety && (
            <div className="max-w-3xl mx-auto mb-6">
              <SafetyNotice answers={answers} />
            </div>
          )}

        </motion.div>
      </div>

      <main className="max-w-5xl mx-auto px-4 py-4 space-y-6 md:space-y-8">

        {/* From the report email: one tap builds and downloads the PDF (a tap, so every browser allows the download). */}
        {fromEmailPdf && primary && (
          <div className="glass rounded-2xl p-4 md:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 border border-primary/40">
            <div className="flex-1">
              <h2 className="font-bold uppercase tracking-tight text-sm md:text-base">Your PDF report is ready</h2>
              <p className="text-xs md:text-sm text-muted-foreground">Photos of your top 5, a comparison, a rotation plan, a try-on guide and a printable shoe log.</p>
            </div>
            <Button
              onClick={() => runDownload('returning')}
              className="bg-gradient-primary glow-primary font-bold uppercase tracking-wider px-6 h-11 rounded-xl text-sm w-full sm:w-auto"
            >
              <Download className="w-4 h-4 mr-2" />
              Download my PDF
            </Button>
          </div>
        )}

        {/* Wear check of the runner's current pair, when they gave the shoe and its distance */}
        <WearCheckCard answers={answers} topMatch={primary?.shoe} />

        {/* Short disclosure right above the first Buy button; the full text sits further down and in the footer. */}
        <AffiliateDisclosure variant="compact" />

        {/* SECTION 2: #1 Shoe Recommendation (Hero Card) */}
        {primary && (
          <motion.div id="top-match" className="scroll-mt-20" {...fadeUp} transition={{ delay: 0.2 }}>
            <div className="glass rounded-2xl p-5 md:p-8 border-primary/20 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-[60px]" />
              <div className="flex items-center gap-3 mb-5">
                <div className="w-12 h-12 rounded-xl bg-gradient-primary flex items-center justify-center glow-primary-sm">
                  <Award className="w-6 h-6 text-primary-foreground" />
                </div>
                <div className="flex-1">
                  <h2 className="text-xl md:text-2xl font-bold uppercase tracking-tight">{topLabel}</h2>
                  <p className="text-xs text-muted-foreground">{safety ? 'A cautious option' : 'Your best match'} out of {shoesAnalyzed} shoes scored</p>
                </div>
                <MatchScoreBadge percent={primary.matchPercent} size="lg" />
              </div>

              {/* Phones: the Buy button is on the first screen, above the photo */}
              {(primaryAmazonUrl || primaryBrandLink) && (
                <a
                  href={primaryAmazonUrl ?? primaryBrandLink!.url}
                  target="_blank"
                  rel={primaryAmazonUrl ? 'noopener noreferrer sponsored nofollow' : 'noopener noreferrer'}
                  onClick={() =>
                    primaryAmazonUrl
                      ? track.affiliateClick({ shoeId: primary.shoe.id, brand: primary.shoe.brand, model: primary.shoe.model, placement: 'result_primary_cta_top', position: 1, resultSlug: slug, matchPercent: primary.matchPercent, category: primary.shoe.category })
                      : track.ctaClick(`brand_site_${primary.shoe.id}`, 'result_primary_cta_top')
                  }
                  className="md:hidden flex items-center justify-center gap-2 bg-gradient-primary glow-primary text-primary-foreground font-bold uppercase tracking-wider h-12 rounded-xl text-sm mb-5"
                >
                  <ShoppingCart className="w-4 h-4" />
                  {primaryAmazonUrl ? 'Check price on Amazon' : primaryBrandLink!.label}
                </a>
              )}

              <div className="md:flex md:gap-6 md:items-start">
                <div className="md:w-2/5 mb-5 md:mb-0">
                  <ShoeImage
                    brand={primary.shoe.brand}
                    model={primary.shoe.model}
                    imageURL={primary.shoe.imageURL}
                    amazonASIN={primary.shoe.amazonASIN}
                    size="md"
                    className="max-h-[210px] md:max-h-none"
                  />
                </div>
                <div className="flex-1">
                  <h3 className="text-2xl md:text-4xl font-bold mb-1">{primary.shoe.brand} {primary.shoe.model}</h3>
                  {(() => {
                    const t = getPriceTier(primary.shoe.priceUSD);
                    return (
                      <div className="flex items-center gap-2 mb-3">
                        <Badge className="bg-primary/10 text-primary border-primary/20 text-xs font-semibold">{t.label}</Badge>
                        <span className="text-xs text-muted-foreground">{t.range}</span>
                      </div>
                    );
                  })()}

                  {/* Shoe spec pills */}
                  <div className="flex flex-wrap gap-2 mb-3">
                    <Badge variant="secondary" className="text-xs gap-1"><Gauge className="w-3 h-3" /> {primary.shoe.cushioning}/10 Cushion</Badge>
                    <Badge variant="secondary" className="text-xs gap-1"><Activity className="w-3 h-3" /> {primary.shoe.dropMM}mm Drop</Badge>
                    <Badge variant="secondary" className="text-xs gap-1"><Timer className="w-3 h-3" /> {primary.shoe.weightGrams}g</Badge>
                    {primary.shoe.widthOptions && <Badge variant="secondary" className="text-xs">Wide Fit Available</Badge>}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 mb-4">
                    {primaryAmazonUrl && (
                      <a
                        href={primaryAmazonUrl}
                        target="_blank"
                        rel="noopener noreferrer sponsored nofollow"
                        onClick={() => track.affiliateClick({ shoeId: primary.shoe.id, brand: primary.shoe.brand, model: primary.shoe.model, placement: 'result_primary_cta', position: 1, resultSlug: slug, matchPercent: primary.matchPercent, category: primary.shoe.category, priceBand: getPriceTier(primary.shoe.priceUSD).label, userTerrain: answers?.terrain, userDistance: answers?.distance, userPronation: answers?.pronation })}
                        className="inline-flex items-center justify-center gap-2 bg-gradient-primary glow-primary text-primary-foreground font-bold uppercase tracking-wider px-6 h-12 rounded-xl hover:opacity-90 transition-all text-sm"
                      >
                        <ShoppingCart className="w-4 h-4" />
                        Check Latest Price{getAmazonListingNote(primary.shoe.id) ? ` (${getAmazonListingNote(primary.shoe.id)})` : ''}
                      </a>
                    )}
                    {!primaryAmazonUrl && primaryBrandLink && (
                      <a
                        href={primaryBrandLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => track.ctaClick(`brand_site_${primary.shoe.id}`, 'result_primary_cta')}
                        className="inline-flex items-center justify-center gap-2 bg-gradient-primary glow-primary text-primary-foreground font-bold uppercase tracking-wider px-6 h-12 rounded-xl hover:opacity-90 transition-all text-sm"
                      >
                        <ShoppingCart className="w-4 h-4" />
                        {primaryBrandLink.label}
                      </a>
                    )}
                    <a
                      href={primary.shoe.reviewURL}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track.reviewClick({ shoeId: primary.shoe.id, brand: primary.shoe.brand, model: primary.shoe.model, placement: 'result_primary_review', resultSlug: slug, matchPercent: primary.matchPercent, category: primary.shoe.category })}
                      className="inline-flex items-center justify-center gap-2 border border-primary/30 text-primary font-semibold px-6 h-12 rounded-xl hover:bg-primary/10 transition-all text-sm"
                    >
                      <BookOpen className="w-4 h-4" />
                      Read GearUpToFit Review
                    </a>
                  </div>

                  {/* Verified spec source — defensibility chip */}
                  <a
                    href={getManufacturerSourceURL(primary.shoe)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-primary transition-colors mb-4"
                  >
                    <ShieldCheck className="w-3 h-3 text-primary" />
                    <span>
                      {primary.shoe.sourceURL
                        ? `Manufacturer spec page · checked ${primary.shoe.lastVerified ?? SHOE_DATABASE_LAST_UPDATED_LABEL}`
                        : `Specs from manufacturer listings · confirm on the ${primary.shoe.brand} site`}
                    </span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>

                  <div className="flex flex-wrap gap-2 mb-4">
                    {primary.shoe.highlights.map(h => (
                      <Badge key={h} className="bg-primary/10 text-primary border-primary/20 text-xs">{h}</Badge>
                    ))}
                  </div>

                  <ul className="space-y-2 mb-5">
                    {primary.reasons.slice(0, 4).map((r, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <CheckCircle className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                        {r}
                      </li>
                    ))}
                  </ul>

                  <div className="mb-5">
                    <WhyBreakdown scored={primary} defaultOpen />
                  </div>

                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Report CTA: right under the #1 match, where the decision is made */}
        <motion.div {...fadeUp}>
          <div className="glass rounded-2xl p-4 md:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 border border-primary/20">
            <div className="flex-1">
              <h3 className="font-bold uppercase tracking-tight text-sm md:text-base">Take this shortlist with you</h3>
              <p className="text-xs md:text-sm text-muted-foreground">A PDF with photos, your top 5, a rotation plan, a try-on guide and a buy button for every shoe.</p>
            </div>
            <Button
              onClick={handleDownloadPDF}
              className="bg-gradient-primary glow-primary font-bold uppercase tracking-wider px-6 h-11 rounded-xl text-sm group w-full sm:w-auto"
            >
              <Download className="w-4 h-4 mr-2 group-hover:animate-bounce" />
              Get my PDF report
            </Button>
          </div>
        </motion.div>

        {/* SECTION 3: Shoe Rotation. A runner on one shoe gets a short note instead of a card that repeats the #1 match. */}
        {rotation && !rotation.speed && !rotation.longRun && (
          <motion.div {...fadeUp} transition={{ delay: 0.3 }}>
            <div className="glass rounded-2xl p-5 md:p-6 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <RotateCcw className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="text-lg md:text-xl font-bold uppercase tracking-tight">One shoe is enough for now</h2>
                <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                  At your current mileage one comfortable daily trainer does the job. Add a second pair when your weekly distance or goals grow. {ROTATION_STATEMENT_SHORT}.
                </p>
              </div>
            </div>
          </motion.div>
        )}
        {rotation && (rotation.speed || rotation.longRun) && (
          <motion.div {...fadeUp} transition={{ delay: 0.3 }}>
            <div className="glass rounded-2xl p-5 md:p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <RotateCcw className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h2 className="text-xl md:text-2xl font-bold uppercase tracking-tight">Your Shoe Rotation</h2>
                  <p className="text-xs text-muted-foreground">A rotation can vary feel and load; it is not medical advice or injury prevention.</p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {[
                  { role: '🏃 Daily Trainer', shoe: rotation.primary, desc: 'Easy runs & recovery' },
                  rotation.speed ? { role: '⚡ Speed Work', shoe: rotation.speed, desc: 'Tempo, intervals & race day' } : null,
                  rotation.longRun ? { role: '🛣️ Long Run', shoe: rotation.longRun, desc: 'Weekly long run (15K+)' } : null,
                ].filter(Boolean).map((item, i) => {
                  const s = item!;
                  const rotationAmazonUrl = getAmazonProductLink(s.shoe.shoe.id, s.shoe.shoe.brand, s.shoe.shoe.model, s.shoe.shoe.amazonASIN);
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.1 }}
                      className="glass rounded-xl p-5 hover:border-primary/20 transition-all group relative overflow-hidden"
                    >
                      {i === 0 && <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-primary" />}
                      <div className="flex items-center justify-between mb-3">
                        <div className="text-xs font-bold uppercase tracking-wider text-primary">{s.role}</div>
                        <MatchScoreBadge percent={s.shoe.matchPercent} size="sm" />
                      </div>
                      <ShoeImage
                        brand={s.shoe.shoe.brand}
                        model={s.shoe.shoe.model}
                        imageURL={s.shoe.shoe.imageURL}
                        amazonASIN={s.shoe.shoe.amazonASIN}
                        size="md"
                        className="mb-3"
                      />
                      <h4 className="font-bold text-lg mb-1">{s.shoe.shoe.brand} {s.shoe.shoe.model}</h4>
                      <p className="text-xs text-muted-foreground mb-2">{s.desc}</p>
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        <span className="text-[10px] bg-secondary/50 px-2 py-0.5 rounded-full">{s.shoe.shoe.cushioning}/10 Cushion</span>
                        <span className="text-[10px] bg-secondary/50 px-2 py-0.5 rounded-full">{s.shoe.shoe.dropMM}mm</span>
                        <span className="text-[10px] bg-secondary/50 px-2 py-0.5 rounded-full">{s.shoe.shoe.weightGrams}g</span>
                      </div>
                      <p className="text-xs text-muted-foreground mb-3">{getPriceTier(s.shoe.shoe.priceUSD).label} · {getPriceTier(s.shoe.shoe.priceUSD).range}</p>
                      <div className="flex gap-2">
                        {rotationAmazonUrl && (
                          <a
                            href={rotationAmazonUrl}
                            target="_blank"
                            rel="noopener noreferrer sponsored nofollow"
                            onClick={() => track.affiliateClick({ shoeId: s.shoe.shoe.id, brand: s.shoe.shoe.brand, model: s.shoe.shoe.model, placement: 'rotation_strategy_card', position: i + 1, slot: s.role.replace(/^[^A-Za-z]+/, ''), resultSlug: slug, matchPercent: s.shoe.matchPercent, category: s.shoe.shoe.category, priceBand: getPriceTier(s.shoe.shoe.priceUSD).label, userTerrain: answers?.terrain, userDistance: answers?.distance, userPronation: answers?.pronation })}
                            className="flex-1 flex items-center justify-center gap-1.5 bg-primary text-primary-foreground font-semibold text-xs px-3 h-9 rounded-lg hover:bg-primary/90 transition-all"
                          >
                            <ShoppingCart className="w-3 h-3" /> Amazon{getAmazonListingNote(s.shoe.shoe.id) ? ` · ${getAmazonListingNote(s.shoe.shoe.id)}` : ''}
                          </a>
                        )}
                        {!rotationAmazonUrl && getBrandBuyLink(s.shoe.shoe) && (
                          <a
                            href={getBrandBuyLink(s.shoe.shoe)!.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => track.ctaClick(`brand_site_${s.shoe.shoe.id}`, 'rotation_strategy_card')}
                            className="flex-1 flex items-center justify-center gap-1.5 bg-primary text-primary-foreground font-semibold text-xs px-3 h-9 rounded-lg hover:bg-primary/90 transition-all"
                          >
                            <ShoppingCart className="w-3 h-3" /> {getBrandBuyLink(s.shoe.shoe)!.label}
                          </a>
                        )}
                        <a
                          href={s.shoe.shoe.reviewURL}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => track.reviewClick({ shoeId: s.shoe.shoe.id, brand: s.shoe.shoe.brand, model: s.shoe.shoe.model, placement: 'rotation_strategy_card', resultSlug: slug, matchPercent: s.shoe.matchPercent, category: s.shoe.shoe.category })}
                          className="flex-1 flex items-center justify-center gap-1.5 border border-border/50 text-muted-foreground text-xs px-3 h-9 rounded-lg hover:border-primary/30 hover:text-primary transition-all"
                        >
                          <BookOpen className="w-3 h-3" /> Review
                        </a>
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              <a
                href="https://gearuptofit.com/running/how-to-choose-the-right-running-shoes/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 mt-5 text-sm text-primary hover:underline font-medium"
              >
                How to choose the right running shoe <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </motion.div>
        )}

        {/* SECTION 4: Head-to-Head Comparison */}
        {topShoes.length >= 3 && (
          <motion.div {...fadeUp} transition={{ delay: 0.35 }}>
            <div className="glass rounded-2xl p-5 md:p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h2 className="text-xl md:text-2xl font-bold uppercase tracking-tight">Head-to-Head Comparison</h2>
                  <p className="text-xs text-muted-foreground">Your top {Math.min(topShoes.length, 5)} matches side by side</p>
                </div>
              </div>
              <ShoeComparisonTable
                shoes={topShoes}
                getAmazonLink={getAmazonProductLink}
                onAffiliateClick={(sc, position) =>
                  track.affiliateClick({
                    shoeId: sc.shoe.id,
                    brand: sc.shoe.brand,
                    model: sc.shoe.model,
                    placement: 'comparison_table',
                    position,
                    resultSlug: slug,
                    matchPercent: sc.matchPercent,
                    category: sc.shoe.category,
                  })
                }
              />
              <div className="mt-3"><AffiliateDisclosure /></div>
            </div>
          </motion.div>
        )}

        {/* Gear that suits this runner (verified Amazon listings, photos from the same listings) */}
        <KitPicks items={kitItems} placement="result_kit" resultSlug={slug} />

        {/* Runner profile: radar + stats */}
        <motion.section {...fadeUp} aria-label="Your runner profile">
          <div className="max-w-3xl mx-auto mb-6">
            <TrustBar variant="compact" />
          </div>
          {/* Runner Profile: Radar + Stats */}
          <div className="grid md:grid-cols-2 gap-4 md:gap-6">
            <motion.div {...fadeUp} className="glass rounded-2xl p-5 md:p-6">
              <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-2">Your Runner Profile</h3>
              <ResponsiveContainer width="100%" height={250}>
                <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="70%">
                  <PolarGrid stroke="hsl(220 15% 25%)" />
                  <PolarAngleAxis dataKey="axis" tick={{ fill: 'hsl(220 10% 55%)', fontSize: 11 }} />
                  <Radar name="Profile" dataKey="value" stroke="hsl(1 76% 56%)" fill="hsl(1 76% 56%)" fillOpacity={0.2} strokeWidth={2} />
                </RadarChart>
              </ResponsiveContainer>
            </motion.div>

            <motion.div {...fadeUp} className="grid grid-cols-2 gap-3">
              {[
                { label: 'Category', value: rec.shoeProfile.category, icon: '👟' },
                { label: 'Cushioning', value: rec.shoeProfile.cushioning, icon: '☁️' },
                { label: 'Drop', value: rec.shoeProfile.dropRange, icon: '📐' },
                { label: 'Support', value: rec.shoeProfile.supportType, icon: '🛡️' },
                { label: 'Mileage', value: `${answers.weeklyMileage} km/wk`, icon: '📊' },
                { label: 'Terrain', value: answers.terrain.charAt(0).toUpperCase() + answers.terrain.slice(1), icon: '🌍' },
              ].map(item => (
                <div key={item.label} className="glass rounded-2xl p-4 text-center group hover:border-primary/30 transition-all">
                  <span className="text-xl mb-1.5 block">{item.icon}</span>
                  <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-0.5">{item.label}</div>
                  <div className="font-bold text-xs md:text-sm">{item.value}</div>
                </div>
              ))}
            </motion.div>
          </div>
        </motion.section>

        {/* Fit Priority — discrete labeled data for AEO/GEO extraction */}
        <motion.section {...fadeUp} aria-labelledby="fit-priority-heading">
          <div className="glass rounded-2xl p-5 md:p-8">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Target className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 id="fit-priority-heading" className="text-xl md:text-2xl font-bold uppercase tracking-tight">Fit Priority</h2>
                <p className="text-xs text-muted-foreground">What to check when you try shoes on, based on your answers.</p>
              </div>
            </div>

            <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {fitPriorities.map((f) => (
                <div key={f.label} className="rounded-xl p-4 bg-card/40 border border-border/60">
                  <dt className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{f.label}</dt>
                  <dd className="text-sm text-foreground/90 leading-snug">{f.detail}</dd>
                </div>
              ))}
            </dl>

            {/* Contextual guides — only shown when relevant to the runner's profile */}
            <div className="mt-6 pt-5 border-t border-border/40 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <a
                href="https://gearuptofit.com/review/best-running-shoes/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium"
              >
                Compare the Best Running Shoes by Runner Type <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="https://gearuptofit.com/running/how-to-choose-the-right-running-shoes/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium"
              >
                Read the Running Shoe Fit Guide <ExternalLink className="w-3 h-3" />
              </a>
              {showBeginnerGuide && (
                <a
                  href="https://gearuptofit.com/review/best-running-shoes-for-beginners/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium"
                >
                  Best Beginner Running Shoes <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </motion.section>


        {/* Inline lead capture — non-modal, scroll-revealed, dismissable. */}
        <InlineLeadCard
          onSubscribed={() => runDownload('given')}
          primaryShoe={primary?.shoe ? `${primary.shoe.brand} ${primary.shoe.model}` : undefined}
          shoeCategory={primary?.shoe?.category}
          weeklyMileage={answers?.weeklyMileage}
          injuries={answers?.injuries}
          report={emailReport}
        />

        {/* SECTION 5: Why This Match Works */}
        <motion.div {...fadeUp} transition={{ delay: 0.4 }}>
          <div className="glass rounded-2xl p-5 md:p-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Target className="w-5 h-5 text-primary" />
              </div>
              <h2 className="text-xl md:text-2xl font-bold uppercase tracking-tight">Why This Match Works</h2>
            </div>
            <p className="text-sm md:text-base text-muted-foreground leading-relaxed mb-4">{rec.whyItWorks}</p>
            <p className="text-sm md:text-base text-muted-foreground leading-relaxed">{rec.categoryExplanation}</p>
            
            {/* Credibility badges */}
            <div className="flex flex-wrap gap-3 mt-5 pt-5 border-t border-border/20">
              {[
                { label: `${shoesAnalyzed} shoes scored`, icon: '👟' },
                { label: '9 weighted factors', icon: '⚖️' },
                { label: 'Reasons shown for every pick', icon: '🔎' },
                { label: 'Commission never changes rankings', icon: '🚫' },
              ].map(badge => (
                <div key={badge.label} className="flex items-center gap-1.5 text-[10px] text-muted-foreground bg-secondary/30 px-3 py-1.5 rounded-full">
                  <span>{badge.icon}</span>
                  <span className="font-medium">{badge.label}</span>
                </div>
              ))}
            </div>
            
            <a
              href="https://gearuptofit.com/running/how-to-choose-the-right-running-shoes/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 mt-5 text-sm text-primary hover:underline font-medium"
            >
              Learn how to choose the right shoe <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </motion.div>

        {/* SECTION 6: Comfort and Support Notes (conditional) */}
        {injuryArticles.length > 0 && (
          <motion.div {...fadeUp} transition={{ delay: 0.45 }}>
            <div className="glass rounded-2xl p-5 md:p-8 border-destructive/20">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center">
                  <Heart className="w-5 h-5 text-destructive" />
                </div>
                <div>
                  <h2 className="text-xl md:text-2xl font-bold uppercase tracking-tight">Comfort and Support Notes</h2>
                  <p className="text-xs text-muted-foreground">Educational resources based on your comfort inputs</p>
                </div>
              </div>

              <div className="mb-5">
                <MedicalDisclaimer variant="inline" />
              </div>

              <div className="space-y-4 mb-5">
                {rec.trainingEmphasis.filter(t => t.toLowerCase().includes('injury') || t.toLowerCase().includes('strength') || t.toLowerCase().includes('warm')).map((tip, i) => (
                  <div key={i} className="flex gap-3 text-sm">
                    <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-destructive/10 border border-destructive/20 flex items-center justify-center text-destructive text-xs font-bold">!</span>
                    <span className="text-muted-foreground leading-relaxed">{tip}</span>
                  </div>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {injuryArticles.map(article => (
                  <a
                    key={article.url}
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-3 p-3 rounded-xl bg-card/50 border border-border/50 hover:border-primary/20 transition-all group"
                  >
                    <span className="text-xl">{article.icon}</span>
                    <div className="min-w-0">
                      <span className="font-semibold text-xs group-hover:text-primary transition-colors block">{article.title}</span>
                      <span className="text-[10px] text-muted-foreground">{article.category}</span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* SECTION 7: Training Emphasis */}
        <motion.div {...fadeUp} transition={{ delay: 0.5 }}>
          <div className="glass rounded-2xl p-5 md:p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-primary" />
              </div>
              <h2 className="text-xl md:text-2xl font-bold uppercase tracking-tight">Training Emphasis</h2>
            </div>
            <ul className="space-y-4">
              {rec.trainingEmphasis.map((tip, i) => (
                <motion.li
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                  className="flex gap-4 text-sm"
                >
                  <span className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary text-xs font-bold">
                    {i + 1}
                  </span>
                  <span className="text-muted-foreground leading-relaxed pt-1">{tip}</span>
                </motion.li>
              ))}
            </ul>
          </div>
        </motion.div>

        {/* SECTION 8: Recommended Reading */}
        <motion.div {...fadeUp} transition={{ delay: 0.55 }}>
          <div className="glass rounded-2xl p-5 md:p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl md:text-2xl font-bold uppercase tracking-tight">Recommended Reading</h2>
                <p className="text-xs text-muted-foreground">Curated articles based on your runner profile</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recommendedArticles.map(article => (
                <a
                  key={article.url}
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3 p-4 rounded-xl bg-card/50 border border-border/50 hover:border-primary/20 transition-all group"
                >
                  <span className="text-2xl flex-shrink-0">{article.icon}</span>
                  <div className="min-w-0">
                    <Badge variant="secondary" className="text-[9px] mb-1.5">{article.category}</Badge>
                    <span className="font-semibold text-sm group-hover:text-primary transition-colors block leading-tight">{article.title}</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary flex-shrink-0 mt-1 group-hover:translate-x-0.5 transition-all" />
                </a>
              ))}
            </div>
          </div>
        </motion.div>

        {/* SECTION 9: Useful Tools */}
        <motion.div {...fadeUp} transition={{ delay: 0.6 }}>
          <div className="glass rounded-2xl p-5 md:p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Wrench className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl md:text-2xl font-bold uppercase tracking-tight">Useful Tools</h2>
                <p className="text-xs text-muted-foreground">Free calculators & planners on GearUpToFit</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {toolLinks.map(tool => (
                <a
                  key={tool.url}
                  href={tool.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3 p-4 rounded-xl bg-card/50 border border-border/50 hover:border-primary/20 transition-all group"
                >
                  <span className="text-2xl flex-shrink-0">{tool.icon}</span>
                  <div className="min-w-0">
                    <span className="font-semibold text-sm group-hover:text-primary transition-colors block">{tool.title}</span>
                    <span className="text-xs text-muted-foreground">{tool.description}</span>
                  </div>
                  <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-primary flex-shrink-0 mt-1" />
                </a>
              ))}
            </div>
          </div>
        </motion.div>

        {/* SECTION 10: Complete Your Kit */}
        <motion.div {...fadeUp} transition={{ delay: 0.65 }}>
          <div className="glass rounded-2xl p-5 md:p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <ShoppingCart className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl md:text-2xl font-bold uppercase tracking-tight">Gear Guides</h2>
                <p className="text-xs text-muted-foreground">Our in-depth buying guides for the rest of your kit</p>
              </div>
            </div>
            <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
              {kitLinks.map(item => (
                <a
                  key={item.url}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-2 p-4 rounded-xl bg-card/50 border border-border/50 hover:border-primary/20 transition-all group text-center"
                >
                  <span className="text-3xl">{item.icon}</span>
                  <span className="font-semibold text-xs group-hover:text-primary transition-colors">{item.title}</span>
                  <span className="text-[10px] text-muted-foreground">{item.category}</span>
                </a>
              ))}
            </div>
          </div>
        </motion.div>

        {/* SECTION 10.5: Research & Sources — defensibility for AI scrapers */}
        <motion.div {...fadeUp} transition={{ delay: 0.65 }}>
          <ResearchSources />
        </motion.div>

        {/* SECTION 10.75: How these shoes are ranked (real, verifiable) */}
        <motion.div {...fadeUp} transition={{ delay: 0.68 }}>
          <MethodologyTeaser />
        </motion.div>

        {/* SECTION 11: FAQ */}
        <motion.div {...fadeUp} transition={{ delay: 0.7 }}>
          <div className="glass rounded-2xl p-5 md:p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <MessageCircle className="w-5 h-5 text-primary" />
              </div>
              <h2 className="text-xl md:text-2xl font-bold uppercase tracking-tight">Frequently Asked Questions</h2>
            </div>
            <Accordion type="single" collapsible className="space-y-2">
              {faqs.map((faq, i) => (
                <AccordionItem key={i} value={`faq-${i}`} className="border border-border/50 rounded-xl px-4 bg-card/30">
                  <AccordionTrigger className="text-sm font-semibold hover:no-underline text-left">{faq.question}</AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-relaxed">{faq.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </motion.div>

        {/* SECTION 12: Download PDF + Share & Retake */}
        <motion.div {...fadeUp} transition={{ delay: 0.75 }}>
          <div className="text-center pt-8 space-y-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
            >
              <div className="glass rounded-2xl p-6 md:p-8 border border-primary/20 max-w-lg mx-auto">
                <div className="w-14 h-14 rounded-2xl bg-gradient-primary mx-auto flex items-center justify-center mb-4 glow-primary">
                  <Download className="w-7 h-7 text-primary-foreground" />
                </div>
                <h3 className="text-xl md:text-2xl font-bold uppercase tracking-tight mb-2">Download Your Report</h3>
                <p className="text-sm text-muted-foreground mb-5">Get a beautiful PDF with your full running profile, shoe matches, and personalized resources.</p>
                <Button
                  onClick={handleDownloadPDF}
                  className="bg-gradient-primary glow-primary font-bold uppercase tracking-wider px-8 h-12 rounded-xl text-sm group w-full sm:w-auto"
                >
                  <Download className="w-4 h-4 mr-2 group-hover:animate-bounce" />
                  Download PDF Report
                </Button>
              </div>
            </motion.div>

            <div className="flex items-center justify-center gap-3 flex-wrap">
              <Button variant="outline" size="sm" onClick={handleShare} className="gap-2 rounded-xl">
                <Copy className="w-4 h-4" /> Copy Link
              </Button>
              <Button variant="outline" size="sm" onClick={shareOnTwitter} className="gap-2 rounded-xl">
                <Twitter className="w-4 h-4" /> Twitter
              </Button>
              <Button variant="outline" size="sm" onClick={shareOnFacebook} className="gap-2 rounded-xl">
                <Facebook className="w-4 h-4" /> Facebook
              </Button>
            </div>

            <Link to="/">
              <Button className="bg-gradient-primary glow-primary font-bold uppercase tracking-[0.15em] px-10 h-14 text-base rounded-2xl group mt-4">
                <RotateCcw className="w-5 h-5 mr-2" />
                Retake Quiz
                <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>

            <p className="text-xs text-muted-foreground">
              Built by{' '}
              <a href="https://gearuptofit.com/about-us/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-medium">
                GearUpToFit
              </a>{' '}
              — Gear Up. Show Up. Level Up.
            </p>
          </div>
        </motion.div>

        {/* Compliance footer: disclosure + medical + data freshness */}
        <div className="pt-8 pb-4 space-y-4 max-w-2xl mx-auto">
          <AffiliateDisclosure variant="footer" />
          <div className="text-center">
            <MedicalDisclaimer variant="compact" />
          </div>
          <p className="text-[10px] text-muted-foreground text-center uppercase tracking-widest">
            Shoe data last reviewed {SHOE_DATABASE_LAST_UPDATED_LABEL} ·{' '}
            <Link to="/methodology" className="text-primary hover:underline normal-case tracking-normal">
              How we score shoes
            </Link>
          </p>
        </div>
      </main>
      <EmailGate
        open={gateOpen}
        mode={gateMode}
        onClose={handleGateClose}
        onUnlock={handleGateUnlock}
        primaryShoe={primary?.shoe ? `${primary.shoe.brand} ${primary.shoe.model}` : undefined}
        shoeCategory={primary?.shoe?.category}
        weeklyMileage={answers?.weeklyMileage}
        injuries={answers?.injuries}
        source="quiz_gate"
        report={emailReport}
      />

      {/* Email capture: opens on exit intent, after ~20s on the page, or once the visitor has read most of it.
          Once per session, never for subscribers, quiet for 7 days after a dismissal. */}
      <ExitIntent disabled={gateOpen} minDwellMs={8000} dwellOpenMs={20000} scrollDepth={0.55} mobileIdleMs={20000}>
        {({ open, close }) => (
          <EmailGate
            open={open}
            onClose={close}
            onUnlock={() => { close(); runDownload('given'); }}
            primaryShoe={primary?.shoe ? `${primary.shoe.brand} ${primary.shoe.model}` : undefined}
            shoeCategory={primary?.shoe?.category}
            source="exit_popup"
            report={emailReport}
            weeklyMileage={answers?.weeklyMileage}
            injuries={answers?.injuries}
            title="Get your PDF report, by download and email"
            subtitle="Sign up and your personalized PDF downloads right away, and we email you a copy. Free, unsubscribe in 1 click."
            benefits={['Your top 3 picks with Amazon photos and links', 'Side-by-side comparison, rotation plan and try-on guide', 'A copy in your inbox, with running tips now and then']}
            ctaLabel="Download + email my report"
          />
        )}
      </ExitIntent>

      {/* Sticky bottom top-match banner — only when a verified Amazon link exists */}
      {primary?.shoe && primaryAmazonUrl && (
        <StickyTopMatchBanner scored={primary} amazonUrl={primaryAmazonUrl} label={topLabel} />
      )}
    </div>
  );
};

export default RunMatchResult;
