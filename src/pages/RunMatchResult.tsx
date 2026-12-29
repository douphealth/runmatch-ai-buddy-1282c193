import { CurrentComparison, Profile, TieChoice } from '@/components/results/Advisor';
import type { FitProfile } from '@/lib/catalog';
/**
 * The result page. Order on purpose: one clear answer, why it fits, the drawn shoe that shows which answer did what
 * (and what would change it), an honest second option, how to try them on. Everything else comes after that.
 *
 * Health answers come from this browser tab (private-answers.ts), never from the address. Warning signs replace the
 * whole page with StopScreen: no shoes, no shop links.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, ArrowRight, Check, CheckCircle, Copy, Download, ExternalLink, Facebook, Mail, RotateCcw, Share2, Twitter } from 'lucide-react';
import { toast } from 'sonner';
import Garage from '@/components/Garage';
import EmailGate, { hasSubscribed } from '@/components/EmailGate';
import SeoHead from '@/components/SeoHead';
import MethodologyTeaser from '@/components/conversion/MethodologyTeaser';
import AffiliateDisclosure from '@/components/results/AffiliateDisclosure';
import HealthCheck from '@/components/results/HealthCheck';
import KitPicks from '@/components/results/KitPicks';
import MedicalDisclaimer from '@/components/results/MedicalDisclaimer';
import ResearchSources from '@/components/results/ResearchSources';
import SafetyNotice from '@/components/results/SafetyNotice';
import ShoeComparisonTable from '@/components/results/ShoeComparisonTable';
import ShoeImage from '@/components/results/ShoeImage';
import ShoeMap from '@/components/results/ShoeMap';
import Shop from '@/components/results/Shop';
import Shortlist from '@/components/results/Shortlist';
import StickyTopMatchBanner from '@/components/results/StickyTopMatchBanner';
import StopScreen from '@/components/results/StopScreen';
import WearCheckCard from '@/components/results/WearCheckCard';
import WhyBreakdown from '@/components/results/WhyBreakdown';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { accessories } from '@/data/accessories';
import { listingForProfile } from '@/lib/amazon-link';
import { track } from '@/lib/analytics';
import { getInjuryArticles, getKitLinks, getRecommendedArticles, getToolLinks } from '@/lib/article-links';
import { assetPath } from '@/lib/asset-path';
import { isCanonicalSlug } from '@/lib/canonical-slugs';
import { getDynamicFAQs } from '@/lib/dynamic-faqs';
import { ROTATION_STATEMENT_SHORT } from '@/lib/evidence';
import { getFitPriorities } from '@/lib/fit-priorities';
import { resultSeo } from '@/lib/page-seo';
import { getPriceTier, SHOE_DATABASE_LAST_UPDATED_LABEL } from '@/lib/price-tier';
import { clearHealthAnswers, getHealthAnswers, setHealthAnswers } from '@/lib/private-answers';
import { answersFromSlug, decodeAnswers, encodeAnswers, generateSlug, withoutHealth, type QuizAnswers } from '@/lib/quiz-data';
import { generateRecommendation } from '@/lib/recommendation-engine';
import { getResultRepresentative } from '@/lib/result-groups';
import { getSafetyNotice } from '@/lib/safety';
import { saveMatch } from '@/lib/saved-matches';
import { fitWord, type ScoredShoe } from '@/lib/scoring-engine';
import { generateResultH1 } from '@/lib/seo';
import { getManufacturerSourceURL } from '@/lib/shoe-sources';
import { buildRotation, buildShortlist, tieSentence, whatIfs, type AnswerKey, type ShortlistPick } from '@/lib/shortlist';
import { appUrl } from '@/lib/site-config';
import type { ReportPayload } from '@/lib/subscribe';

const card = 'rounded-3xl border border-border/60 bg-card p-5 md:p-9';

const Section = ({ id, title, lead, children, className = '' }: { id: string; title: string; lead?: ReactNode; children: ReactNode; className?: string }) => (
  <section aria-labelledby={`${id}-title`} id={id} className={`scroll-mt-20 ${card} ${className}`}>
    <h2 id={`${id}-title`} className="text-2xl font-bold leading-tight md:text-3xl">{title}</h2>
    {lead && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">{lead}</p>}
    <div className="mt-5">{children}</div>
  </section>
);

const Specs = ({ scored }: { scored: ScoredShoe }) => {
  const s = scored.shoe;
  const items = [
    { k: 'Cushioning', v: `${s.cushioning}/10` },
    { k: 'Heel drop', v: `${s.dropMM} mm` },
    { k: 'Weight', v: `${s.weightGrams} g` },
    { k: 'Widths', v: s.widthOptions ? 'Regular, wide' : 'Regular only' },
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
      {items.map((i) => (
        <div key={i.k}>
          <dt className="text-xs text-muted-foreground">{i.k}</dt>
          <dd className="font-semibold">{i.v}</dd>
        </div>
      ))}
    </dl>
  );
};

const Photo = ({ scored, size = 'md' }: { scored: ScoredShoe; size?: 'sm' | 'md' | 'lg' }) => (
  <ShoeImage brand={scored.shoe.brand} model={scored.shoe.model} imageURL={scored.shoe.imageURL} amazonASIN={scored.shoe.amazonASIN} size={size} interactive={false} />
);

const nameOf = (p: ScoredShoe) => `${p.shoe.brand} ${p.shoe.model}`;

const LinkList = ({ items }: { items: { url: string; title: string; note?: string }[] }) => (
  <ul className="divide-y divide-border/60">
    {items.map((a) => (
      <li key={a.url}>
        <a href={a.url} target="_blank" rel="noopener noreferrer" className="group flex min-h-12 items-center justify-between gap-4 py-3 text-sm hover:text-primary md:text-base">
          <span><span className="font-medium">{a.title}</span>{a.note && <span className="block text-xs text-muted-foreground md:text-sm">{a.note}</span>}</span>
          <ExternalLink className="h-4 w-4 flex-shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden />
        </a>
      </li>
    ))}
  </ul>
);

const RunMatchResult = () => {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  // null: this visitor has not answered the health question in this tab.
  const [health, setHealth] = useState<string[] | null>(() => getHealthAnswers());
  const heading = useRef<HTMLHeadingElement>(null);
  const changed = useRef(false);

  const encoded = searchParams.get('d');
  const fromEmailPdf = searchParams.get('pdf') === '1';

  const { publicAnswers, personalized } = useMemo(() => {
    const decoded = encoded ? decodeAnswers(encoded) : null;
    // Without a usable payload, build the answers from the address so search visitors and crawlers get a full page.
    return { publicAnswers: decoded ?? answersFromSlug(slug), personalized: !!decoded };
  }, [encoded, slug]);

  const [fit, setFit] = useState<FitProfile>({});
  const [preference,choose]=useState<string>();
  useEffect(()=>{setFit({});choose(undefined)},[slug,encoded]);
  const profile = <Profile fit={fit} save={next=>{setFit(next);choose(undefined)}} current={publicAnswers?.currentShoe}/>;
  const answers: QuizAnswers | null = useMemo(
    () => (publicAnswers ? { ...publicAnswers, fitProfile:fit, preference, injuries: health ?? [] } : null),
    [publicAnswers, health,fit,preference],
  );

  const list = useMemo(() => (answers ? buildShortlist(answers) : null), [answers]);
  const recommendation = useMemo(() => (answers && list && !list.stop ? generateRecommendation(answers) : null), [answers, list]);
  const rotation = useMemo(() => (answers && list && !list.stop ? buildRotation(answers) : null), [answers, list]);
  const changes = useMemo(() => (answers && list && !list.stop ? whatIfs(answers) : []), [answers, list]);
  const topShoes = useMemo(() => (list?.picks ?? []).map((p) => p.scored), [list]);
  const first = list?.picks[0];
  const second = list?.picks[1];

  // Head tags and JSON-LD: the same for everyone with this address, whatever they told us about their health.
  const seo = useMemo(
    () => (slug && publicAnswers ? resultSeo(slug, publicAnswers, { personalized: !!encoded }) : null),
    [slug, publicAnswers, encoded],
  );

  // One result_view per result. It reports the pick for the public answers, so a health answer (which can change the
  // first shoe, or remove it) can never be read back from our statistics.
  useEffect(() => {
    if (!slug || !publicAnswers) return;
    const pick = buildShortlist(withoutHealth(publicAnswers)).picks[0]?.scored;
    if (!pick) return;
    track.resultView({ slug, primaryShoe: nameOf(pick), matchPercent: pick.matchPercent, category: pick.shoe.category, personalized: !!encoded });
  }, [slug, publicAnswers, encoded]);

  // Remember the result on this device for the home page. Nothing is saved when the answer is "see a clinician".
  useEffect(() => {
    if (!slug || !first || !publicAnswers) return;
    saveMatch({
      slug,
      url: `/results/${slug}${encoded ? `?d=${encodeURIComponent(encodeAnswers(publicAnswers))}` : ''}`,
      label: nameOf(first.scored),
      subtitle: `${publicAnswers.paceGoal === 'walk' ? 'walking' : publicAnswers.distance === 'mixed' ? 'any distance' : publicAnswers.distance.replace('-', ' ')} · ${publicAnswers.terrain === 'mixed' ? 'road and trail' : publicAnswers.terrain}`,
    });
  }, [slug, first, publicAnswers, encoded]);

  // After the quiz, or after an answer was changed on this page, start at the answer.
  useEffect(() => {
    if (!personalized && !changed.current) return;
    changed.current = false;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [personalized, encoded]);

  const answerHealth = (next: string[]) => {
    setHealthAnswers(next);
    setHealth(next);
    window.scrollTo({ top: 0 });
  };
  const askHealthAgain = () => {
    clearHealthAnswers();
    setHealth(null);
  };

  const changeAnswer = (key: AnswerKey, value: string) => {
    if (!publicAnswers) return;
    const next: QuizAnswers = { ...publicAnswers, [key]: value };
    changed.current = true;
    navigate(`/results/${generateSlug(next)}?d=${encodeURIComponent(encodeAnswers(next))}`);
  };

  // What the Worker emails back on sign-up: this page (without health answers) and the first three picks.
  const emailReport = useMemo<ReportPayload | undefined>(() => {
    if (!slug || !publicAnswers || !topShoes.length) return undefined;
    return {
      path: `/results/${slug}${encoded ? `?d=${encodeURIComponent(encodeAnswers(publicAnswers))}` : ''}`,
      picks: topShoes.slice(0, 3).map((p) => ({ name: nameOf(p), url: listingForProfile(p.shoe.id,fit) ?? undefined })),
    };
  }, [slug, encoded, publicAnswers, topShoes, fit]);

  const shareUrl = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('pdf');
    if (encoded && publicAnswers) url.searchParams.set('d', encodeAnswers(publicAnswers));
    return url.toString();
  };

  const handleShare = async () => {
    const url = shareUrl();
    const text = first ? `The Shoe Finder says: start with the ${nameOf(first.scored)}. Find yours free at GearUpToFit.` : 'Free running shoe finder by GearUpToFit';
    // Prefer the share sheet on phones; fall back to the clipboard.
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'My Shoe Finder result', text, url });
        return;
      } catch {
        /* cancelled or unsupported: copy instead */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success('Link copied. It does not contain your health answers.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy the link');
    }
  };

  const runDownload = useCallback(async (email: 'given' | 'skipped' | 'returning' = 'skipped') => {
    if (!answers || !recommendation || !rotation) return;
    const toastId = toast.loading('Building your report with shoe photos...');
    try {
      const pdf = await (await import('@/lib/pdf-generator')).generateResultsPDF({ answers, recommendation, rotation, topShoes, slug: slug ?? undefined });
      if (slug) track.pdfDownload({ slug, category: rotation.primary.shoe.category, email });
      // Some browsers block or hide a download that starts on its own, so the toast offers the same file again.
      toast.success('Your shoe report is ready', {
        id: toastId,
        description: `Saved as ${pdf.fileName}. Not in your downloads? Tap Open PDF.`,
        duration: 20000,
        action: { label: 'Open PDF', onClick: () => pdf.open() },
      });
      if (email === 'skipped' && !hasSubscribed()) {
        window.setTimeout(() => {
          toast('Want this report by email too?', {
            description: 'We send your picks and a link to the PDF.',
            duration: 14000,
            action: { label: 'Email it to me', onClick: () => setGateOpen(true) },
          });
        }, 2500);
      }
    } catch (err) {
      console.error('[pdf] generation failed', err);
      toast.error('Could not build the report. Please try again.', { id: toastId });
    }
  }, [answers, recommendation, rotation, topShoes, slug]);

  const handleDownloadPDF = () => runDownload(hasSubscribed() ? 'returning' : 'skipped');

  // From the buttons in the answer to the email box right below it.
  const goToEmail = () => {
    document.getElementById('keep')?.scrollIntoView({ block: 'start' });
    document.getElementById('keep-email')?.focus({ preventScroll: true });
  };

  // Social shares point at the clean result page (no answers in the URL).
  const publicResultUrl = slug ? appUrl(`results/${isCanonicalSlug(slug) ? getResultRepresentative(slug) : slug}`) : appUrl();
  const shareOnTwitter = () =>
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent('I found a running shoe to try first with the free Shoe Finder by @GearUpToFit:')}&url=${encodeURIComponent(publicResultUrl)}`, '_blank');
  const shareOnFacebook = () =>
    window.open(`https://www.facebook.com/dialog/share?app_id=966242223397117&href=${encodeURIComponent(publicResultUrl)}&quote=${encodeURIComponent('I found a running shoe to try first with the free Shoe Finder by GearUpToFit.')}`, '_blank');

  if (answers && list && !list.stop && !first) return (
    <main id="main-content" className="mx-auto max-w-2xl space-y-5 px-4 py-10">
      <Helmet><title>No compatible shoe | Shoe Finder</title><meta name="robots" content="noindex,follow" /></Helmet>
      <h1 className="text-3xl font-bold" role="status">No reliable match</h1>
      <SafetyNotice answers={answers}/>
      <p>{list.notes.join(' ')}</p>
      {answers.terrain==='mixed' && <p>We require a model listed for both road and trail. If you mostly run on one surface, you can select it in the quiz.</p>}
      {answers.terrain==='track' && <p>Our track listings focus on fast sessions and racing. We do not substitute a race shoe for everyday training.</p>}
      {fit.width==='extra-wide' && <p>Extra wide needs an exact regional chart. Select the market and size chart in your profile.</p>}
      {profile}
      <Link to="/" className="inline-block py-3 underline">Review quiz answers</Link>
    </main>
  );
  if (!answers || !list || (!list.stop && (!first || !recommendation || !rotation))) {
    return (
      <main id="main-content" className="flex min-h-screen items-center justify-center bg-gradient-dark px-4">
        <Helmet>
          <title>No results found | Shoe Finder</title>
          <meta name="robots" content="noindex,follow" />
        </Helmet>
        <div className="space-y-5 text-center">
          <h1 className="text-3xl font-bold">We cannot read this result</h1>
          <p className="text-muted-foreground">The link may be cut off. The quiz takes about a minute.</p>
          <Button asChild className="h-12 bg-primary px-8 font-bold"><Link to="/">Take the quiz</Link></Button>
        </div>
      </main>
    );
  }

  if (list.stop) {
    return (
      <>
        {seo && <SeoHead seo={seo} />}
        <StopScreen answers={answers} onBack={askHealthAgain} onRestart={() => { clearHealthAnswers(); navigate('/'); }} />
      </>
    );
  }

  const pick = first!;
  const top = pick.scored;
  const rec = recommendation!;
  const safety = getSafetyNotice(answers);
  const tie = tieSentence(list);
  const price = getPriceTier(top.shoe.priceUSD);
  const amazonUrl = listingForProfile(top.shoe.id,fit);
  const label = list.keep ? (list.keep.successor ? 'The new version of the pair you like' : 'Keep the pair you like') : safety ? safety.topPickLabel : 'Start with this one';
  const reading = [...getInjuryArticles(answers.injuries).slice(0, 2), ...getRecommendedArticles(withoutHealth(answers))].slice(0, 5);
  const extraPairs = [
    rotation!.speed && { role: 'For fast days', text: 'A lighter pair for intervals, tempo runs and races.', scored: rotation!.speed },
    rotation!.longRun && { role: 'For long runs', text: 'More foam for your longest, easiest run.', scored: rotation!.longRun },
  ].filter((x): x is { role: string; text: string; scored: ScoredShoe } => !!x);

  const review = (p: ScoredShoe, placement: string) => (
    <a
      href={p.shoe.reviewURL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => track.reviewClick({ shoeId: p.shoe.id, brand: p.shoe.brand, model: p.shoe.model, placement, resultSlug: slug, matchPercent: p.matchPercent, category: p.shoe.category })}
      className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4 hover:text-primary"
    >
      GearUpToFit guide <ExternalLink className="h-3.5 w-3.5" aria-hidden />
    </a>
  );

  const otherPick = (p: ShortlistPick, i: number) => (
    <li key={p.scored.shoe.id} className="flex flex-col rounded-2xl border border-border/60 bg-background/40 p-4">
      <Photo scored={p.scored} size="sm" />
      <p className="mt-4 text-sm font-semibold text-kicker">{p.label}</p>
      <h3 className="text-xl font-bold leading-tight">{nameOf(p.scored)}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.difference}.</p>
      <p className="mb-4 mt-1 text-sm leading-relaxed">Choose it if {p.chooseIf}.</p>
      <div className="mt-auto"><Shop fit={fit} shoe={p.scored.shoe} placement="result_alternative" position={i} /></div>
    </li>
  );

  return (
    <div className="min-h-screen overflow-x-clip bg-gradient-dark pb-32">
      {seo && <SeoHead seo={seo} />}

      <header className="sticky top-0 z-20 glass-strong px-3 py-2 [@media(max-height:480px)]:static">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2">
          <Link to="/" className="flex min-h-11 items-center gap-2 pr-2 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            <img src={assetPath('/images/gearuptofit-logo-64.webp')} alt="" className="h-6 w-6 rounded object-contain" width={24} height={24} />
            Shoe Finder
          </Link>
          <div className="flex items-center gap-1">
            <Garage />
            <Button variant="ghost" size="icon" onClick={handleShare} aria-label="Share this result" className="h-11 w-11 hover:bg-primary/10">
              {copied ? <CheckCircle className="h-5 w-5 text-primary" aria-hidden /> : <Share2 className="h-5 w-5" aria-hidden />}
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-5xl space-y-5 px-3 py-4 sm:px-4 md:space-y-8 md:py-8">
        {!personalized && <p className="px-1 text-sm text-muted-foreground md:text-base">A general answer for this kind of runner. <Link to="/" className="font-semibold text-foreground underline underline-offset-4">Take the quiz</Link> for yours.</p>}
        {!personalized && <h1 className="px-1 text-2xl font-bold leading-tight md:text-4xl">{generateResultH1(answers)}</h1>}

        {fromEmailPdf && (
          <div className="flex flex-col gap-3 rounded-2xl border border-primary/40 bg-card p-4 sm:flex-row sm:items-center">
            <p className="flex-1 text-sm">Your PDF is ready: your picks, a comparison, a try-on guide and a printable shoe log.</p>
            <Button onClick={() => runDownload('returning')} className="h-12 rounded-xl bg-primary px-6 font-bold"><Download className="mr-2 h-4 w-4" aria-hidden /> Download my PDF</Button>
          </div>
        )}

        <SafetyNotice answers={answers} />
        {/* Before the shop buttons: a health answer can change the pick, or stop it */}
        {health === null && <HealthCheck onAnswer={answerHealth} />}
        {profile}
        {list.question && <TieChoice question={list.question} value={preference} choose={choose}/>}
        <div className="sr-only" aria-live="polite">{nameOf(top)} · {list.tied} close matches</div>
        <WearCheckCard answers={answers} topMatch={top.shoe} />

        {/* 1. The answer */}
        <section id="top-match" aria-labelledby="answer-title" className="scroll-mt-20 overflow-hidden rounded-3xl border border-border/60 bg-card">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_1.1fr]">
            <div className="min-w-0 p-3 pb-0 md:p-5 md:pr-0">
              <ShoeImage brand={top.shoe.brand} model={top.shoe.model} imageURL={top.shoe.imageURL} amazonASIN={top.shoe.amazonASIN} size="md" interactive={false} className="!aspect-[16/10] md:!aspect-auto md:h-full md:min-h-[380px]" />
            </div>
            <div className="min-w-0 p-5 md:p-9">
              <p className="text-sm font-semibold text-kicker md:text-base">{label}</p>
              {personalized ? (
                <h1 id="answer-title" ref={heading} tabIndex={-1} className="mt-1 text-4xl font-bold leading-[1.05] outline-none md:text-6xl">{nameOf(top)}</h1>
              ) : (
                <h2 id="answer-title" className="mt-1 text-4xl font-bold leading-[1.05] md:text-6xl">{nameOf(top)}</h2>
              )}
              <p className="mt-3 text-base leading-relaxed text-foreground/90 md:text-lg">{rec.shoeProfile.summary}</p>

              <ul className="mt-4 space-y-2" aria-label="Why it fits">
                {top.reasons.slice(0, 4).map((r) => (
                  <li key={r} className="flex items-start gap-2.5 text-sm leading-snug md:text-base">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary md:h-5 md:w-5" strokeWidth={3} aria-hidden /> {r}
                  </li>
                ))}
              </ul>
              {top.watchOuts[0] && <p className="mt-3 text-sm leading-relaxed text-muted-foreground"><strong className="text-foreground">Think twice:</strong> {top.watchOuts[0]}</p>}

              {list.keep && !list.keep.successor && (
                <p className="mt-4 rounded-2xl bg-secondary/60 p-4 text-sm leading-relaxed">You already like this shoe, and that beats any quiz. Buy the same model again when yours wears out. The picks below are only for when you want a change.</p>
              )}
              {list.keep?.successor && (
                <p className="mt-4 rounded-2xl bg-secondary/60 p-4 text-sm leading-relaxed">You like your {list.keep.current.brand} {list.keep.current.model}. It is an older model now, and this one replaced it. New versions can feel different, so try it on. If your pair still feels good, keep wearing it.</p>
              )}

              {slug && (
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button variant="outline" onClick={goToEmail} className="h-12 flex-1 gap-2 rounded-xl border-primary/60 px-4 font-bold"><Mail className="h-4 w-4 text-primary" aria-hidden /> Email it to me</Button>
                  <Button variant="outline" onClick={handleDownloadPDF} className="h-12 flex-1 gap-2 rounded-xl border-primary/60 px-4 font-bold"><Download className="h-4 w-4 text-primary" aria-hidden /> Get the PDF</Button>
                </div>
              )}
              <div className="mt-6"><Shop fit={fit} shoe={top.shoe} placement="result_primary_cta" large /></div>
            </div>
          </div>

          <div className="space-y-4 border-t border-border/60 p-5 md:px-9 md:py-6">
            {(tie || list.notes.length > 0) && (
              <div className="space-y-2 text-sm leading-relaxed md:text-base" data-testid="tie-note">
                {tie && <p><strong>How sure are we? {fitWord(top)}, but not the only one.</strong> {tie}</p>}
                {list.notes.map((n) => <p key={n}>{n}</p>)}
              </div>
            )}
            {!tie && !list.keep && <p className="text-sm leading-relaxed md:text-base" data-testid="tie-note"><strong>How sure are we? {fitWord(top)}.</strong> Only one candidate remains in this group.</p>}
            <Specs scored={top} />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              {review(top, 'result_primary_review')}
              <a href={getManufacturerSourceURL(top.shoe)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm underline underline-offset-4 hover:text-primary">
                Check with {top.shoe.brand} <ExternalLink className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
              </a>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">Launch price: {price.range}. Cushioning is our own 1–10 scale. We have not tested this shoe in a lab.</p>
            <WhyBreakdown scored={top} />
          </div>
        </section>

        <CurrentComparison id={answers.currentShoe} pick={top.shoe}/>
        {/* The result by email or as a PDF: right under the answer, where people look for it */}
        {slug && <Shortlist answers={answers} slug={slug} picks={topShoes} rotation={rotation!} onDownload={handleDownloadPDF} />}

        {health !== null && (
          <p className="px-1 text-sm text-muted-foreground">
            {safety ? 'Your health answer is included here.' : 'You told us you have no pain or injury.'} It stays in this tab.{' '}
            <button type="button" onClick={askHealthAgain} className="min-h-11 font-semibold text-foreground underline underline-offset-4">Change it</button>
          </p>
        )}

        {/* 2. Which answer shaped which part, and what would change the answer */}
        <ShoeMap key={top.shoe.id} answers={answers} first={pick} second={second} changes={changes} onChangeAnswer={changeAnswer} />

        {/* 3. An honest second option */}
        {second && (
          <section id="second-option" aria-labelledby="second-title" className={`scroll-mt-20 ${card}`}>
            <div className="grid gap-5 md:grid-cols-[1fr_1.4fr] md:gap-9">
              <Photo scored={second.scored} />
              <div>
                <p className="text-sm font-semibold text-kicker md:text-base">A different kind: {second.label.toLowerCase()}</p>
                <h2 id="second-title" className="mt-1 text-3xl font-bold leading-tight md:text-4xl">{nameOf(second.scored)}</h2>
                <p className="mt-3 text-base leading-relaxed">Choose this one if {second.chooseIf}.</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Next to the first pick: {second.difference.charAt(0).toLowerCase() + second.difference.slice(1)}.</p>
                {second.scored.watchOuts[0] && <p className="mt-2 text-sm leading-relaxed text-muted-foreground"><strong className="text-foreground">Think twice:</strong> {second.scored.watchOuts[0]}</p>}
                <div className="mt-5"><Shop fit={fit} shoe={second.scored.shoe} placement="result_second_option" position={2} /></div>
              </div>
            </div>
          </section>
        )}

        {/* 4. The test that decides */}
        <Section id="try-on" title={answers.paceGoal === 'walk' ? 'Try on. Walk in them. Trust comfort.' : 'Try on. Jog in them. Trust comfort.'} lead="Your feet decide, not this page. If you buy online, do this indoors on a clean floor and check the return terms first.">
          <ol className="grid gap-4 md:grid-cols-3 md:gap-6">
            {[
              { t: 'Try two different ones', d: `Put on the first pick${second ? ' and the second option' : ''}, with the socks you wear for it. Late in the day is best, when feet are a little bigger.` },
              { t: answers.paceGoal === 'walk' ? 'Walk for a few minutes' : 'Jog for a few minutes', d: 'Go up and down a step and take a few turns. Nothing should pinch, rub or slip.' },
              { t: 'Keep the pair you forget', d: 'The better shoe is the one you stop noticing. If that is neither of ours, that is fine too.' },
            ].map((s, i) => (
              <li key={s.t} className="flex gap-4 md:block">
                <span aria-hidden className="font-['Oswald'] text-4xl font-bold leading-none text-primary md:text-6xl">{i + 1}</span>
                <div className="md:mt-3">
                  <h3 className="text-lg font-bold">{s.t}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
          <h3 className="mt-7 text-lg font-bold">What to check</h3>
          <dl className="mt-2 divide-y divide-border/60">
            {getFitPriorities(answers).map((f) => (
              <div key={f.label} className="grid gap-1 py-2.5 text-sm sm:grid-cols-[9rem_1fr]">
                <dt className="font-semibold">{f.label}</dt>
                <dd className="text-muted-foreground">{f.detail}.</dd>
              </div>
            ))}
          </dl>
        </Section>

        {/* 5. The rest of the shortlist */}
        {list.picks.length > 2 && (
          <Section id="more-picks" title={list.picks.length === 3 ? 'One more that differs' : `${list.picks.length === 5 ? 'Three' : 'Two'} more, each different`} lead="We chose these to differ from the first pick in a way you can feel, not because they score higher.">
            <ul className="grid gap-4 md:grid-cols-3">{list.picks.slice(2).map((p, i) => otherPick(p, i + 3))}</ul>
          </Section>
        )}

        {/* 6. Second pair */}
        <Section
          id="second-pair"
          title={extraPairs.length ? 'If you want more than one pair' : 'One pair is enough'}
          lead={extraPairs.length ? `You do not need this. It can make sense at ${answers.weeklyMileage} km a week. ${ROTATION_STATEMENT_SHORT}.` : `${answers.paceGoal === 'walk' ? 'For walking, one comfortable pair does the job.' : 'At your distance one comfortable pair does the job.'} Spend the rest on socks you like.`}
        >
          {extraPairs.length > 0 && (
            <ul className="grid gap-4 md:grid-cols-2">
              {extraPairs.map((e, i) => (
                <li key={e.role} className="flex flex-col rounded-2xl border border-border/60 bg-background/40 p-4">
                  <Photo scored={e.scored} size="sm" />
                  <p className="mt-4 text-sm font-semibold text-kicker">{e.role}</p>
                  <h3 className="text-xl font-bold">{nameOf(e.scored)}</h3>
                  <p className="mb-4 mt-1 text-sm text-muted-foreground">{e.text} Launch price: {getPriceTier(e.scored.shoe.priceUSD).range}.</p>
                  <div className="mt-auto"><Shop fit={fit} shoe={e.scored.shoe} placement="rotation_strategy_card" position={i + 2} /></div>
                </li>
              ))}
            </ul>
          )}
          <h3 className={`text-lg font-bold ${extraPairs.length ? 'mt-7' : ''}`}>{safety ? 'Go gently' : 'While you get used to them'}</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
            {rec.trainingEmphasis.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </Section>

        {/* 7. Take it along */}
        <section aria-labelledby="pdf-title" className={card}>
            <h2 id="pdf-title" className="text-2xl font-bold">Take it to the shop</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">The PDF has your picks, how they differ, a try-on checklist and a shoe log you can print. Or have it all sent to your inbox.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={handleDownloadPDF} className="h-12 rounded-xl bg-primary px-6 font-bold"><Download className="mr-2 h-4 w-4" aria-hidden /> Download the PDF</Button>
              <Button variant="outline" onClick={goToEmail} className="h-12 gap-2 rounded-xl px-6 font-bold"><Mail className="h-4 w-4" aria-hidden /> Email it to me</Button>
            </div>
            <div className="flex flex-wrap gap-2 pt-5">
              <Button variant="outline" onClick={handleShare} className="h-11 gap-2 rounded-xl"><Copy className="h-4 w-4" aria-hidden /> Share</Button>
              <Button variant="outline" onClick={shareOnTwitter} aria-label="Share on Twitter" className="h-11 w-11 rounded-xl p-0"><Twitter className="h-4 w-4" aria-hidden /></Button>
              <Button variant="outline" onClick={shareOnFacebook} aria-label="Share on Facebook" className="h-11 w-11 rounded-xl p-0"><Facebook className="h-4 w-4" aria-hidden /></Button>
            </div>
        </section>

        {topShoes.length >= 3 && (
          <Section id="compare" title="All picks side by side" lead="Catalog weights can use different sample sizes. Swipe sideways on a phone.">
            <ShoeComparisonTable fit={fit} shoes={topShoes} labels={list.picks.map((p) => p.label)} />
          </Section>
        )}

        <KitPicks title="Useful extras" subtitle="Optional. None of these change how a shoe fits." items={accessories} placement="result_kit" resultSlug={slug} />

        <div className="grid gap-5 md:grid-cols-2 md:gap-8">
          <Section id="reading" title="Read next"><LinkList items={reading} /></Section>
          <Section id="tools" title="Free tools and guides">
            <LinkList items={[{ url: 'https://gearuptofit.com/fitness-plan/', title: 'Free 8-week fitness plan' }, ...getToolLinks(answers).slice(0, 2).map((t) => ({ url: t.url, title: t.title })), ...getKitLinks().slice(0, 2)]} />
          </Section>
        </div>

        <details className={`group ${card}`}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-2xl font-bold marker:hidden [&::-webkit-details-marker]:hidden" style={{ fontFamily: 'Oswald, sans-serif' }}>
            The research behind this <ArrowRight className="h-5 w-5 flex-shrink-0 transition-transform group-open:rotate-90" aria-hidden />
          </summary>
          <div className="mt-5 space-y-5"><MethodologyTeaser /><ResearchSources /></div>
        </details>

        <Section id="faq" title="Questions people ask">
          <Accordion type="single" collapsible>
            {getDynamicFAQs(answers).map((faq, i) => (
              <AccordionItem key={faq.question} value={`faq-${i}`} className="border-border/60">
                <AccordionTrigger className="min-h-12 text-left text-sm font-semibold hover:no-underline md:text-base">{faq.question}</AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Section>

        <footer className="mx-auto max-w-2xl space-y-4 pt-4 text-center">
          <Button asChild variant="outline" className="h-12 rounded-xl px-6 font-semibold"><Link to="/"><RotateCcw className="mr-2 h-4 w-4" aria-hidden /> Take the quiz again</Link></Button>
          <AffiliateDisclosure variant="footer" />
          <MedicalDisclaimer variant="compact" />
          <p className="text-xs text-muted-foreground">
            Shoe data last reviewed {SHOE_DATABASE_LAST_UPDATED_LABEL} · <Link to="/methodology/" className="underline underline-offset-4 hover:text-primary">How we score shoes</Link> · Built by{' '}
            <a href="https://gearuptofit.com/about-us/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-primary">GearUpToFit</a>
          </p>
        </footer>
      </main>

      <EmailGate
        open={gateOpen}
        mode="subscribe"
        onClose={() => setGateOpen(false)}
        onUnlock={() => setGateOpen(false)}
        primaryShoe={nameOf(top)}
        shoeCategory={top.shoe.category}
        weeklyMileage={answers.weeklyMileage}
        source="quiz_gate"
        report={emailReport}
      />

      {/* Bottom bar: only when a checked Amazon link exists */}
      {amazonUrl && <StickyTopMatchBanner scored={top} amazonUrl={amazonUrl} label={list.keep ? 'Your pair' : safety ? safety.topPickLabel : 'First pick'} />}
    </div>
  );
};

export default RunMatchResult;
