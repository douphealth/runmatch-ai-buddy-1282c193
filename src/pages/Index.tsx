import { lazy, Suspense, useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getQuizSteps, QuizAnswers, defaultAnswers, generateSlug, encodeAnswers } from '@/lib/quiz-data';
import SeoHead from '@/components/SeoHead';
import { landingSeo } from '@/lib/landing-seo';
import QuizHero from '@/components/quiz/QuizHero';
import { track } from '@/lib/analytics';
import { setHealthAnswers, clearHealthAnswers } from '@/lib/private-answers';
import { saveProgress, loadProgress, clearProgress } from '@/lib/quiz-progress';
import { whenPageSettles } from '@/lib/page-timing';

// The quiz screens are their own chunk (animation library, shoe picker); see QuizFlow.tsx.
const loadQuizFlow = () => import('@/components/quiz/QuizFlow');
const QuizFlow = lazy(loadQuizFlow);

const QuizFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-gradient-dark" role="status" aria-label="Loading the quiz">
    <div className="w-10 h-10 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
  </div>
);

const Index = () => {
  const [currentStep, setCurrentStep] = useState(-1);
  const [answers, setAnswers] = useState<QuizAnswers>(defaultAnswers);
  const navigate = useNavigate();
  const quizStartedAt = useRef<number | null>(null);
  // The newest answers, for the auto-advance timer that fires shortly after a tap.
  const latest = useRef(answers);
  latest.current = answers;

  useEffect(() => { track.quizView(); }, []);

  // Fetch the quiz screens once the page has settled (first tap, scroll or key press, or shortly after load),
  // so "Get My Match" usually opens them instantly without their download competing with the first screen.
  useEffect(() => {
    whenPageSettles(() => { loadQuizFlow().catch(() => { /* retried when the quiz starts */ }); });
  }, []);

  // Structured data (WebApplication, HowTo, FAQPage, WebSite) is baked into the
  // pre-rendered HTML by scripts/prerender.mts. It is deliberately NOT injected
  // again here: a second, different FAQPage block is what produced Google's
  // "duplicate field FAQPage" error.

  const setAnswer = useCallback((key: string, value: string | number | string[]) => {
    setAnswers(prev => {
      const next = { ...prev, [key]: value };
      latest.current = next;
      return next;
    });
  }, []);

  const steps = getQuizSteps(answers);

  const canProceed = () => {
    const step = steps[currentStep];
    if (!step || step.optional || step.type === 'slider' || step.type === 'brand-multi') return true;
    const val = answers[step.id as keyof QuizAnswers];
    return step.type === 'multi' ? (val as string[]).length > 0 : !!val;
  };

  const handleNext = useCallback(() => {
    const now = latest.current;
    const list = getQuizSteps(now);
    const step = list[currentStep];
    if (!step) return;
    // Choices are counted, not reported. Only the slider and the optional lists send their value, as before.
    const reportsValue = step.type !== 'single' && step.id !== 'injuries';
    track.quizStep(step.trackIndex, step.id, reportsValue ? now[step.id as keyof QuizAnswers] as string | number | string[] : undefined);
    if (currentStep < list.length - 1) {
      setCurrentStep(currentStep + 1);
      return;
    }
    // People who only walk are not asked for a race distance; the address and the engine use "mixed".
    const final: QuizAnswers = { ...now, distance: now.paceGoal === 'walk' || !now.distance ? 'mixed' : now.distance };
    setHealthAnswers(final.injuries);
    const slug = generateSlug(final);
    track.quizComplete({
      slug,
      durationMs: quizStartedAt.current ? Date.now() - quizStartedAt.current : 0,
      usedCurrentShoe: !!final.currentShoe,
    });
    clearProgress();
    navigate(`/results/${slug}?d=${encodeURIComponent(encodeAnswers(final))}`);
  }, [currentStep, navigate]);

  const handleBack = () => {
    setCurrentStep(prev => Math.max(-1, prev - 1));
  };

  const handleMultiSelect = useCallback((stepId: string, value: string) => {
    setAnswers(prev => {
      const current = prev[stepId as keyof QuizAnswers] as string[];
      let list: string[];
      if (value === 'none') list = ['none'];
      else {
        const filtered = current.filter(v => v !== 'none');
        list = filtered.includes(value) ? filtered.filter(v => v !== value) : [...filtered, value];
      }
      const next = { ...prev, [stepId]: list };
      latest.current = next;
      return next;
    });
  }, []);

  // Persist quiz progress so people can resume after closing the tab. Health answers are left out by saveProgress.
  useEffect(() => {
    if (currentStep < 0) return;
    const step = getQuizSteps(answers)[currentStep];
    if (step) saveProgress({ answers, step: step.id });
  }, [answers, currentStep]);

  const handleStart = useCallback(() => {
    quizStartedAt.current = Date.now();
    clearHealthAnswers();
    setAnswers(defaultAnswers);
    track.quizStart();
    setCurrentStep(0);
  }, []);

  const handleResume = useCallback(() => {
    const p = loadProgress();
    if (!p) { handleStart(); return; }
    const restored: QuizAnswers = { ...defaultAnswers, ...p.answers, injuries: [] };
    setAnswers(restored);
    quizStartedAt.current = Date.now();
    track.quizStart();
    track.ctaClick('quiz_resume', 'hero');
    // Health answers are never saved, so someone who had passed that question answers it again.
    const list = getQuizSteps(restored);
    const saved = Math.max(0, list.findIndex((s) => s.id === p.step));
    setCurrentStep(Math.min(saved, list.findIndex((s) => s.id === 'injuries')));
  }, [handleStart]);

  const handleRestart = useCallback(() => {
    clearProgress();
    handleStart();
  }, [handleStart]);

  if (currentStep === -1) {
    return (
      <>
        <SeoHead seo={landingSeo()} />
        <QuizHero onStart={handleStart} onResume={handleResume} onRestart={handleRestart} />
      </>
    );
  }

  return (
    <>
      <SeoHead seo={landingSeo()} />
      <Suspense fallback={<QuizFallback />}>
        <QuizFlow
          steps={steps}
          currentStep={currentStep}
          answers={answers}
          canProceed={canProceed()}
          setAnswer={setAnswer}
          handleMultiSelect={handleMultiSelect}
          handleNext={handleNext}
          handleBack={handleBack}
          handleRestart={handleRestart}
        />
      </Suspense>
    </>
  );
};

export default Index;
