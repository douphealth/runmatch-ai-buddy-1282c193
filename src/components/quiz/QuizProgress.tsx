import { motion } from 'framer-motion';
import type { QuizStep } from '@/lib/quiz-data';

interface QuizProgressProps {
  steps: QuizStep[];
  currentStep: number;
}

const LABELS: Record<string, string> = {
  terrain: 'Terrain',
  paceGoal: 'Use',
  weeklyMileage: 'Distance',
  distance: 'Race',
  feel: 'Feel',
  footType: 'Width',
  pronation: 'Support',
  injuries: 'Health',
  brand: 'Brand',
  budget: 'Budget',
  currentShoe: 'Your shoe',
};

const QuizProgress = ({ steps, currentStep }: QuizProgressProps) => {
  const label = LABELS[steps[currentStep].id] ?? 'Quiz';
  const done = ((currentStep + 1) / steps.length) * 100;
  // The last step is optional, so it is not counted as a question.
  const total = steps.filter((s) => !s.optional).length;
  const optional = !!steps[currentStep].optional;
  return (
    <div className="sticky top-0 z-20 glass-strong px-4 py-3">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-2 text-xs font-bold">
          <span className="uppercase tracking-wider">{label}</span>
          <span className="tabular-nums text-muted-foreground">
            {optional ? 'Optional' : <>Question <span className="text-foreground">{currentStep + 1}</span> of {total}</>}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Quiz progress"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={currentStep + 1}
          aria-valuetext={optional ? `Optional: ${label}` : `Question ${currentStep + 1} of ${total}: ${label}`}
          className="h-1.5 bg-secondary/60 rounded-full overflow-hidden"
        >
          <motion.div
            className="h-full bg-gradient-primary rounded-full"
            initial={false}
            animate={{ width: `${done}%` }}
            transition={{ duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
          />
        </div>
      </div>
    </div>
  );
};

export default QuizProgress;
