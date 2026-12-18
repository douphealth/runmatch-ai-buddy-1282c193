import { lazy, Suspense, useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { quizSteps, QuizAnswers, defaultAnswers, generateSlug, encodeAnswers } from '@/lib/quiz-data';
import SeoHead from '@/components/SeoHead';
import { landingSeo } from '@/lib/landing-seo';
import QuizHero from '@/components/quiz/QuizHero';
import { track } from '@/lib/analytics';
import { saveProgress, loadProgress, clearProgress } from '@/lib/quiz-progress';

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

  useEffect(() => { track.quizView(); }, []);

  // Fetch the quiz screens once the page is idle, so "Get My Match" opens them instantly.
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };
    const preload = () => { loadQuizFlow().catch(() => { /* retried when the quiz starts */ }); };
    if (w.requestIdleCallback) w.requestIdleCallback(preload, { timeout: 2500 });
    else window.setTimeout(preload, 1200);
  }, []);

  // Structured data (WebApplication, HowTo, FAQPage, WebSite) is baked into the
  // pre-rendered HTML by scripts/prerender.mts. It is deliberately NOT injected
  // again here: a second, different FAQPage block is what produced Google's
  // "duplicate field FAQPage" error.

  const progress = currentStep >= 0 ? ((currentStep + 1) / quizSteps.length) * 100 : 0;

  const answeredCount = useMemo(() => {
    let count = 0;
    if (answers.footType) count++;
    if (answers.pronation) count++;
    if (answers.weeklyMileage !== 30) count++;
    if (answers.distance) count++;
    if (answers.terrain) count++;
    if (answers.paceGoal) count++;
    if (answers.injuries.length > 0) count++;
    if (answers.brand.length > 0) count++;
    if (answers.budget.length > 0) count++;
    return count;
  }, [answers]);

  const confidencePercent = Math.round((answeredCount / 9) * 100);

  const setAnswer = useCallback((key: string, value: string | number | string[]) => {
    setAnswers(prev => ({ ...prev, [key]: value }));
  }, []);

  const canProceed = () => {
    if (currentStep < 0) return true;
    const step = quizSteps[currentStep];
    const val = answers[step.id as keyof QuizAnswers];
    if (step.optional) return true;
    if (step.type === 'slider') return true;
    if (step.type === 'brand-multi') return true; // optional
    if (step.type === 'multi') return (val as string[]).length > 0;
    return !!val;
  };

  const handleNext = useCallback(() => {
    setCurrentStep(prev => {
      if (prev >= 0 && prev < quizSteps.length) {
        const step = quizSteps[prev];
        const val = answers[step.id as keyof QuizAnswers] as string | number | string[];
        track.quizStep(prev, step.id, val);
      }
      if (prev < quizSteps.length - 1) return prev + 1;
      const slug = generateSlug(answers);
      const encoded = encodeAnswers(answers);
      track.quizComplete({
        slug,
        durationMs: quizStartedAt.current ? Date.now() - quizStartedAt.current : 0,
        usedCurrentShoe: !!answers.currentShoe,
      });
      clearProgress();
      navigate(`/results/${slug}?d=${encoded}`);
      return prev;
    });
  }, [answers, navigate]);

  const handleBack = () => {
    setCurrentStep(prev => Math.max(-1, prev - 1));
  };

  const handleMultiSelect = useCallback((stepId: string, value: string) => {
    setAnswers(prev => {
      const current = prev[stepId as keyof QuizAnswers] as string[];
      if (value === 'none') return { ...prev, [stepId]: ['none'] };
      const filtered = current.filter(v => v !== 'none');
      if (filtered.includes(value)) {
        return { ...prev, [stepId]: filtered.filter(v => v !== value) };
      }
      return { ...prev, [stepId]: [...filtered, value] };
    });
  }, []);

  // Persist quiz progress to localStorage so users can resume after closing
  // the tab. Cleared on completion (navigate) and on explicit reset.
  useEffect(() => {
    if (currentStep < 0) return;
    saveProgress({ answers, step: currentStep });
  }, [answers, currentStep]);

  const handleStart = useCallback(() => {
    quizStartedAt.current = Date.now();
    track.quizStart();
    setCurrentStep(0);
  }, []);

  const handleResume = useCallback(() => {
    const p = loadProgress();
    if (!p) { handleStart(); return; }
    setAnswers(p.answers);
    quizStartedAt.current = Date.now();
    track.quizStart();
    track.ctaClick('quiz_resume', 'hero');
    setCurrentStep(Math.min(p.step, quizSteps.length - 1));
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
          currentStep={currentStep}
          answers={answers}
          progress={progress}
          confidencePercent={confidencePercent}
          canProceed={canProceed()}
          setAnswer={setAnswer}
          handleMultiSelect={handleMultiSelect}
          handleNext={handleNext}
          handleBack={handleBack}
        />
      </Suspense>
    </>
  );
};

export default Index;
