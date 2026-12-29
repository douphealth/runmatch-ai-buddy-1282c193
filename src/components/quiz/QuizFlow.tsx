/**
 * The quiz screens (progress bar, question, navigation). A separate chunk from
 * the landing hero: it brings the animation library and the shoe picker, which
 * the hero does not need. Index.tsx preloads it as soon as the page is idle, so
 * it is normally ready before the visitor presses "Get My Match".
 */
import { useEffect, useRef, useState } from 'react';
import { motion, MotionConfig } from 'framer-motion';
import type { QuizAnswers, QuizStep } from '@/lib/quiz-data';
import { getTriage } from '@/lib/safety';
import { setHealthAnswers } from '@/lib/private-answers';
import { isJump } from '@/lib/quiz-history';
import QuizProgress from '@/components/quiz/QuizProgress';
import QuizStepContent from '@/components/quiz/QuizStepContent';
import QuizNavigation from '@/components/quiz/QuizNavigation';
import StopScreen from '@/components/results/StopScreen';

export interface QuizFlowProps {
  steps: QuizStep[];
  currentStep: number;
  answers: QuizAnswers;
  canProceed: boolean;
  setAnswer: (key: string, value: string | number | string[]) => void;
  handleMultiSelect: (stepId: string, value: string) => void;
  handleNext: () => void;
  handleBack: () => void;
  handleRestart: () => void;
}

/** Time to see the choice before the next question slides in. */
const ADVANCE_MS = 280;

const QuizFlow = ({ steps, currentStep, answers, canProceed, setAnswer, handleMultiSelect, handleNext, handleBack, handleRestart }: QuizFlowProps) => {
  const step = steps[currentStep];
  const isLast = currentStep === steps.length - 1;
  const heading = useRef<HTMLHeadingElement>(null);
  const timer = useRef<number>();
  const [stopped, setStopped] = useState(false);

  // Warning signs end the quiz here. Nothing is sent and the address does not change, so nobody can tell from a
  // link or from our statistics that this happened.
  const stop = step.id === 'injuries' && getTriage(answers).stop;

  // Fetch the shoe picker (and with it the shoe database), then the result page, while the runner answers: the last
  // tap then shows the answer instead of a loading circle.
  useEffect(() => {
    import('@/components/quiz/CurrentShoePicker')
      .then(() => import('@/pages/RunMatchResult'))
      .catch(() => { /* loaded again when they are needed */ });
  }, []);

  // The phone's Back button closes the stop screen first. Its history entry is a copy of the question's own.
  useEffect(() => {
    const close = (e: PopStateEvent) => { if (!isJump(e)) setStopped(false); };
    window.addEventListener('popstate', close);
    return () => window.removeEventListener('popstate', close);
  }, []);

  // Each question starts at the top with its heading focused, so screen readers announce it and keyboards start there.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    const id = window.setTimeout(() => heading.current?.focus({ preventScroll: true }), 60);
    return () => { window.clearTimeout(id); window.clearTimeout(timer.current); };
  }, [currentStep, stopped]);

  // One tap, one step: a double tap must not skip the next question.
  const autoAdvance = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(handleNext, ADVANCE_MS);
  };
  const next = () => {
    window.clearTimeout(timer.current);
    if (stop) {
      setHealthAnswers(answers.injuries); // this tab only, so a saved result opened next still respects it
      window.history.pushState(window.history.state, '');
      setStopped(true);
    } else handleNext();
  };
  const back = () => {
    window.clearTimeout(timer.current);
    if (stopped) {
      setStopped(false);
      window.history.back();
    } else handleBack();
  };
  const restart = () => {
    setStopped(false);
    handleRestart();
  };

  if (stopped) return <StopScreen answers={answers} onBack={back} onRestart={restart} />;

  return (
    <MotionConfig reducedMotion="user">
      <main id="main-content" className="min-h-screen flex flex-col bg-gradient-dark relative overflow-x-clip">
        <div className="fixed inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute inset-0 bg-gradient-to-b from-background via-background/95 to-background" />
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[150px]" />
        </div>

        <QuizProgress steps={steps} currentStep={currentStep} />

        <div className="flex-1 flex items-start md:items-center justify-center px-4 py-5 md:py-8 relative z-10">
          <div className="w-full max-w-2xl">
            {/* No exit animation: the next question is there at once, so its heading can take the focus. */}
              <motion.div
                key={step.id}
                initial={{ opacity: 0, x: 32 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
              >
                <QuizStepContent
                  step={step}
                  headingRef={heading}
                  answers={answers}
                  setAnswer={setAnswer}
                  handleMultiSelect={handleMultiSelect}
                  onAutoAdvance={step.type === 'single' ? autoAdvance : undefined}
                />
              </motion.div>
            {stop && (
              <p role="alert" className="mt-5 rounded-xl border-2 border-warning/40 bg-warning/5 p-4 text-sm leading-relaxed">
                <strong>This needs a clinician first, not a shoe.</strong> Press the button below to see who to ask and when to hurry. We will not show shoes for this answer.
              </p>
            )}
          </div>
        </div>

        <QuizNavigation
          onBack={back}
          onNext={next}
          canProceed={canProceed}
          isLast={isLast}
          stop={stop}
          hint={step.type === 'single' && !canProceed ? 'Tap an answer' : undefined}
        />
      </main>
    </MotionConfig>
  );
};

export default QuizFlow;
