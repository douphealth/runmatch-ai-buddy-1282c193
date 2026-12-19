/**
 * Landing hero. Everything above the fold is plain markup and CSS, with no
 * animation library: the build pre-renders this exact markup into index.html
 * (scripts/prerender.mts), so the first paint is the real page and nothing
 * waits for JavaScript to fade in. The sections below the hero and the exit
 * popup are separate chunks (see LandingSections / LandingExitIntent).
 */
import { lazy, startTransition, Suspense, useEffect, useState, type ReactNode } from 'react';
import { ArrowRight, Shield, RotateCcw, Target, ChevronDown, Home, Clock, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { assetPath } from '@/lib/asset-path';
import TrustBar from '@/components/conversion/TrustBar';
import { whenOnScreen, whenPageSettles } from '@/lib/page-timing';
import { hasProgress } from '@/lib/quiz-progress';

const SECTIONS_ID = 'landing-sections';
// The sections below the hero are already in the pre-rendered HTML, and their links work without JavaScript.
// React takes them over (loads their chunk, the shoe data, and hydrates) only once they come on screen, so
// that work no longer competes with the first screen. Until then React leaves the server HTML untouched.
const LandingSections = lazy(() => whenOnScreen(SECTIONS_ID).then(() => import('./LandingSections')));
const LandingExitIntent = lazy(() => import('./LandingExitIntent'));

const HIGH_PRIORITY = { fetchpriority: 'high' } as Record<string, string>;

// One element, created once: when the hero re-renders while this pre-rendered section is still being picked up
// (its chunk loading), React sees the same element and leaves it alone instead of discarding the server HTML.
const BELOW_THE_FOLD = (
  <div id={SECTIONS_ID}>
    <Suspense fallback={<div className="min-h-[50vh]" aria-hidden="true" />}>
      <LandingSections />
    </Suspense>
  </div>
);

/** Mounts its children once the page has settled (first tap, scroll or key press, or shortly after load). */
const AfterPageSettles = ({ children }: { children: ReactNode }) => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    whenPageSettles(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, []);
  return ready ? <>{children}</> : null;
};

interface QuizHeroProps {
  onStart: () => void;
  onResume?: () => void;
  onRestart?: () => void;
}

const features = [
  { icon: Target, label: 'Shoe Profile', desc: 'Personalized match' },
  { icon: RotateCcw, label: 'Rotation Plan', desc: '2-3 shoe strategy' },
  { icon: Shield, label: 'Safety Notes', desc: 'When to see a pro' },
];

const ResumeBanner = ({ onResume, onRestart }: { onResume: () => void; onRestart: () => void }) => (
  <div
    className="animate-in fade-in-0 slide-in-from-top-2 duration-300 glass rounded-2xl p-4 mb-6 max-w-xl mx-auto border border-primary/30 flex items-center gap-3"
    role="status"
  >
    <div className="w-9 h-9 rounded-lg bg-primary/15 flex items-center justify-center flex-shrink-0">
      <Clock className="w-4 h-4 text-primary" />
    </div>
    <div className="flex-1 text-left min-w-0">
      <p className="text-sm font-semibold">Resume your quiz?</p>
      <p className="text-xs text-muted-foreground">We saved your answers. Pick up where you left off.</p>
    </div>
    <Button size="sm" onClick={onResume} className="bg-primary hover:bg-primary/90 h-9 px-3 text-xs">
      Resume <ArrowRight className="ml-1 w-3 h-3" />
    </Button>
    <button
      type="button"
      onClick={onRestart}
      aria-label="Discard and restart quiz"
      className="text-muted-foreground hover:text-foreground transition p-1"
    >
      <X className="w-4 h-4" />
    </button>
  </div>
);

const QuizHero = ({ onStart, onResume, onRestart }: QuizHeroProps) => {
  const [canResume, setCanResume] = useState(false);
  // A transition, so React may finish hydrating the page before showing the banner.
  useEffect(() => { startTransition(() => setCanResume(hasProgress())); }, []);
  return (
    <>
    <main id="main-content" className="min-h-screen flex flex-col relative overflow-hidden">
      {/* Hero background */}
      <div className="absolute inset-0">
        {/* AVIF 30 KB / WebP 50 KB instead of the 92 KB JPEG (kept as the fallback). */}
        <picture>
          <source type="image/avif" srcSet={assetPath('/images/hero-shoes.avif')} />
          <source type="image/webp" srcSet={assetPath('/images/hero-shoes.webp')} />
          <img
            src={assetPath('/images/hero-shoes.jpg')}
            alt="Premium running shoes with dramatic red lighting"
            className="w-full h-full object-cover"
            width={1600}
            height={900}
            // The LCP image: fetch it first. Lower-case attribute on purpose, React 18 passes it through as-is.
            {...HIGH_PRIORITY}
          />
        </picture>
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/85 to-background/30" />
        <div className="absolute inset-0 bg-gradient-to-r from-background/70 to-transparent" />
      </div>

      {/* Animated background particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            className="absolute bottom-0 w-1 h-1 bg-primary/30 rounded-full animate-float-up"
            style={{ left: `${20 + i * 15}%`, animationDuration: `${4 + i * 1.5}s`, animationDelay: `${i * 0.8}s` }}
          />
        ))}
      </div>

      {/* Top bar */}
      <div className="relative z-10 flex items-center justify-between px-4 md:px-8 py-4">
        <div className="flex items-center gap-2">
          <img
            src={assetPath('/images/gearuptofit-logo-64.webp')}
            alt="GearUpToFit Logo"
            className="w-8 h-8 rounded-lg object-contain"
            width={32}
            height={32}
          />
          <span className="text-xs font-bold uppercase tracking-[0.2em]">RunMatch AI</span>
        </div>
        <a
          href="/"
          className="group flex items-center gap-2 px-3 py-1.5 rounded-full glass hover:bg-primary/15 hover:border-primary/40 transition-all duration-300"
        >
          <Home className="w-3.5 h-3.5 text-primary group-hover:scale-110 transition-transform" />
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-foreground/70 group-hover:text-primary transition-colors">Home</span>
        </a>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 relative z-10 pb-12">
        <div className="text-center max-w-3xl">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full glass mb-6 md:mb-8">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-[10px] md:text-xs font-semibold uppercase tracking-[0.25em] text-primary">
              Personalized · AI-Powered · Free
            </span>
          </div>

          {/* Heading */}
          <h1 className="text-[2rem] sm:text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight mb-4 md:mb-6 uppercase leading-[0.95] sm:leading-[0.9] break-words">
            Running Shoe Finder Quiz
            <span className="block text-gradient mt-2 text-[1.5rem] sm:text-2xl md:text-4xl lg:text-5xl normal-case tracking-tight">
              Find the Right Running Shoes for Your Feet, Mileage, Terrain and Budget
            </span>
          </h1>

          <p
            className="text-sm sm:text-base md:text-lg text-muted-foreground mb-8 md:mb-10 max-w-2xl mx-auto leading-relaxed px-2 sm:px-0"
          >
            Answer a few questions about your running goal, weekly mileage, terrain, foot shape,
            cushioning preference, support needs, injury history and budget. RunMatch AI gives you
            a practical running shoe profile so you can compare neutral, stability, cushioned,
            trail, race-day and walking-friendly shoes with less guesswork.
          </p>

          {/* Features row */}
          <div className="flex items-stretch justify-center gap-3 md:gap-4 mb-8 md:mb-10">
            {features.map((f) => (
              <div
                key={f.label}
                className="glass rounded-xl p-3 md:p-4 flex flex-col items-center gap-2 flex-1 max-w-[140px]"
              >
                <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-primary/15 border border-primary/20 flex items-center justify-center">
                  <f.icon className="w-5 h-5 md:w-6 md:h-6 text-primary" />
                </div>
                <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-foreground">
                  {f.label}
                </span>
                <span className="text-[9px] md:text-[10px] text-muted-foreground hidden md:block">
                  {f.desc}
                </span>
              </div>
            ))}
          </div>

          {/* CTA */}
          <div className="space-y-4">
            {canResume && onResume && onRestart && (
              <ResumeBanner
                onResume={() => { setCanResume(false); onResume(); }}
                onRestart={() => { setCanResume(false); onRestart(); }}
              />
            )}
            <Button
              size="lg"
              onClick={onStart}
              className="h-14 md:h-16 px-10 md:px-16 text-base md:text-lg font-bold uppercase tracking-[0.15em] rounded-2xl bg-gradient-primary hover:opacity-90 transition-all glow-primary animate-pulse-glow group"
            >
              {canResume ? 'Start a new quiz' : 'Get My Match'}
              <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Button>
            <a className="block text-center text-sm font-semibold underline underline-offset-4 py-2" href="wear/">Already running in a pair? Check its remaining mileage</a>

            <div className="flex items-center justify-center gap-4 text-[10px] md:text-xs text-muted-foreground">
              <span className="flex items-center gap-1">🔒 No signup</span>
              <span className="w-1 h-1 rounded-full bg-muted-foreground/30" />
              <span>⏱ 2 min</span>
              <span className="w-1 h-1 rounded-full bg-muted-foreground/30" />
              <span>🎯 100% free</span>
            </div>

            {/* Trust bar — real, verifiable facts about the tool */}
            <TrustBar className="mt-6 max-w-xl mx-auto" />
            <p className="text-xs text-muted-foreground">
              <a href="/shoe-finder/methodology/" className="underline hover:text-primary">How we rank shoes</a>
              {' · '}Amazon affiliate links are marked and never affect rankings
            </p>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 animate-bounce" aria-hidden="true">
          <ChevronDown className="w-5 h-5 text-muted-foreground/50" />
        </div>
      </div>
    </main>

    {/* Below the fold: its own chunk, pre-rendered into the HTML at build time. */}
    {BELOW_THE_FOLD}

    {/* Exit-intent email capture: browser-only, renders nothing until it opens, and is only loaded once the
        page has settled (it pulls in the animation library). */}
    <AfterPageSettles>
      <Suspense fallback={null}>
        <LandingExitIntent />
      </Suspense>
    </AfterPageSettles>
    </>
  );
};

export default QuizHero;
