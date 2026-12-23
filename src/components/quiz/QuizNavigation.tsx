import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface QuizNavigationProps {
  onBack: () => void;
  onNext: () => void;
  canProceed: boolean;
  isLast: boolean;
  /** A warning sign was chosen: the button leads to advice, not to shoes. */
  stop?: boolean;
  /** Shown in place of the button until there is an answer. */
  hint?: string;
}

const QuizNavigation = ({ onBack, onNext, canProceed, isLast, stop = false, hint }: QuizNavigationProps) => (
  <div className="sticky bottom-0 glass-strong px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:py-4 z-20">
    <div className="max-w-2xl mx-auto flex items-center justify-between gap-4 min-h-12">
      <Button variant="ghost" onClick={onBack} className="gap-2 h-11 text-muted-foreground hover:text-foreground rounded-xl">
        <ArrowLeft className="w-4 h-4" aria-hidden /> Back
      </Button>
      {hint ? (
        <span className="text-sm text-muted-foreground">{hint}</span>
      ) : (
        <Button
          onClick={onNext}
          disabled={!canProceed}
          className={`gap-2 h-12 font-bold rounded-xl ${isLast && !stop ? 'bg-gradient-primary glow-primary px-7 text-base' : 'bg-primary hover:bg-primary/90 px-7'}`}
        >
          {stop ? 'See what to do' : isLast ? 'Show my shoe' : 'Next'}
          <ArrowRight className="w-4 h-4" aria-hidden />
        </Button>
      )}
    </div>
  </div>
);

export default QuizNavigation;
