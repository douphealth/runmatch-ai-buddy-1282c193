/**
 * The quiz screens (progress bar, question, navigation). A separate chunk from
 * the landing hero: it brings the animation library and the shoe picker, which
 * the hero does not need. Index.tsx preloads it as soon as the page is idle, so
 * it is normally ready before the visitor presses "Get My Match".
 */
import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain } from 'lucide-react';
import type { QuizAnswers } from '@/lib/quiz-data';
import { quizSteps } from '@/lib/quiz-data';
import QuizProgress from '@/components/quiz/QuizProgress';
import QuizStepContent from '@/components/quiz/QuizStepContent';
import QuizNavigation from '@/components/quiz/QuizNavigation';

export interface QuizFlowProps {
  currentStep: number;
  answers: QuizAnswers;
  progress: number;
  confidencePercent: number;
  canProceed: boolean;
  setAnswer: (key: string, value: string | number | string[]) => void;
  handleMultiSelect: (stepId: string, value: string) => void;
  handleNext: () => void;
  handleBack: () => void;
}

const QuizFlow = ({
  currentStep,
  answers,
  progress,
  confidencePercent,
  canProceed,
  setAnswer,
  handleMultiSelect,
  handleNext,
  handleBack,
}: QuizFlowProps) => {
  const step = quizSteps[currentStep];
  const isLast = currentStep === quizSteps.length - 1;

  // Fetch the shoe picker (and with it the shoe database the result page also needs) while the runner answers.
  useEffect(() => {
    import('@/components/quiz/CurrentShoePicker').catch(() => { /* loaded again when its step opens */ });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-dark relative overflow-hidden">
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-background via-background/95 to-background" />
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[150px]" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/3 rounded-full blur-[120px]" />
      </div>

      <QuizProgress currentStep={currentStep} totalSteps={quizSteps.length} progress={progress} />

      <div className="flex-1 flex items-center justify-center px-4 py-6 md:py-8 relative z-10">
        <div className="w-full max-w-2xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 60, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -60, scale: 0.98 }}
              transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
            >
              <QuizStepContent
                step={step}
                answers={answers}
                setAnswer={setAnswer}
                handleMultiSelect={handleMultiSelect}
                onAutoAdvance={step.type === 'single' ? handleNext : undefined}
              />
            </motion.div>
          </AnimatePresence>

          {currentStep >= 2 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="mt-6 glass rounded-xl p-3 flex items-center gap-3"
            >
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Brain className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Profile completeness</span>
                  <span className="text-xs font-bold text-primary">{confidencePercent}%</span>
                </div>
                <div className="h-1.5 bg-secondary/50 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-primary rounded-full"
                    initial={false}
                    animate={{ width: `${confidencePercent}%` }}
                    transition={{ duration: 0.6, ease: 'easeOut' }}
                  />
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      <QuizNavigation
        onBack={handleBack}
        onNext={handleNext}
        canProceed={canProceed}
        isLast={isLast}
        hideNext={step.type === 'single'}
      />
    </div>
  );
};

export default QuizFlow;
