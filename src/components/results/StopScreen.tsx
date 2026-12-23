import { useEffect, useRef } from 'react';
import { ArrowLeft, ExternalLink, HeartPulse, RotateCcw } from 'lucide-react';
import { getStopAdvice } from '@/lib/safety';
import type { QuizAnswers } from '@/lib/quiz-data';

interface StopScreenProps {
  answers: Pick<QuizAnswers, 'injuries'>;
  /** Back to the health question. */
  onBack: () => void;
  onRestart: () => void;
}

/**
 * Shown instead of shoes when someone reports warning signs or feet that cannot feel a badly fitting shoe.
 * On purpose it has no product, shop link, email form, PDF or share button, and it sends no analytics event.
 */
const StopScreen = ({ answers, onBack, onRestart }: StopScreenProps) => {
  const advice = getStopAdvice(answers);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, []);
  if (!advice) return null;

  return (
    <main id="main-content" data-testid="stop-screen" className="min-h-screen bg-gradient-dark px-4 py-6 md:py-14">
      <article className="mx-auto max-w-2xl">
        <button type="button" onClick={onBack} className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Change my health answer
        </button>

        <div className="rounded-3xl border border-warning/40 bg-card p-6 md:p-10">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-warning/15">
            <HeartPulse className="h-7 w-7 text-warning" aria-hidden />
          </div>
          <h1 ref={heading} tabIndex={-1} className="mb-4 text-3xl font-bold leading-tight outline-none md:text-5xl">{advice.title}</h1>
          <p className="mb-7 text-base leading-relaxed text-foreground/90 md:text-lg">{advice.summary}</p>

          <div role="note" className="mb-7 rounded-2xl border-l-4 border-warning bg-warning/10 p-4 text-sm leading-relaxed md:text-base">
            <strong className="block text-warning">When it cannot wait</strong>
            {advice.urgent}
          </div>

          <h2 className="mb-3 text-xl font-bold">What to do next</h2>
          <ol className="space-y-4">
            {advice.steps.map((s, i) => (
              <li key={s} className="flex gap-4 text-sm leading-relaxed md:text-base">
                <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-secondary font-bold" aria-hidden>{i + 1}</span>
                <span className="pt-1 text-foreground/90">{s}</span>
              </li>
            ))}
          </ol>

          <a href={advice.source.url} target="_blank" rel="noopener noreferrer" className="mt-7 inline-flex min-h-11 items-center gap-2 text-sm font-medium underline underline-offset-4 hover:text-primary">
            {advice.source.label} <ExternalLink className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
          </a>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
          This answer stays in this browser tab and is gone when you close it. It is not in the page address, and we did not send it anywhere. This is general information, not medical advice.
        </p>
        <button type="button" onClick={onRestart} className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4 hover:text-primary">
          <RotateCcw className="h-4 w-4" aria-hidden /> Start the quiz again
        </button>
      </article>
    </main>
  );
};

export default StopScreen;
