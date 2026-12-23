import { useState } from 'react';
import { HeartPulse } from 'lucide-react';
import { quizSteps } from '@/lib/quiz-data';

interface HealthCheckProps {
  onAnswer: (list: string[]) => void;
}

const OPTIONS = quizSteps.find((s) => s.id === 'injuries')!.options!.filter((o) => o.value !== 'none');

/**
 * For people who did not answer the health question in this tab: a shared link, a saved result or a page from search.
 * Health answers are never in the address, so the page has to ask again.
 */
const HealthCheck = ({ onAnswer }: HealthCheckProps) => {
  const [list, setList] = useState<string[]>([]);
  const toggle = (v: string) => setList((l) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]));

  return (
    <details className="group rounded-2xl border border-warning/35 bg-warning/5" data-testid="health-check">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 text-sm leading-snug marker:hidden md:text-base [&::-webkit-details-marker]:hidden">
        <HeartPulse className="h-5 w-5 flex-shrink-0 text-warning" aria-hidden />
        <span className="flex-1"><strong>Pain, a recent injury, or numb feet?</strong> Tell us before you buy. It can change the answer.</span>
        <span className="flex-shrink-0 text-sm font-semibold underline underline-offset-4 group-open:hidden">Check</span>
      </summary>
      <div className="px-4 pb-4">
        <fieldset>
          <legend className="mb-3 text-sm text-muted-foreground">Choose all that apply. This stays in this browser tab. It is never put in the link or sent to us.</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {OPTIONS.map((o) => (
              <label key={o.value} className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${list.includes(o.value) ? 'border-warning bg-warning/10' : 'border-border bg-card/60'}`}>
                <input type="checkbox" checked={list.includes(o.value)} onChange={() => toggle(o.value)} className="mt-0.5 h-5 w-5 flex-shrink-0 accent-primary" />
                <span><span className="font-semibold">{o.label}</span>{o.description && <span className="block text-xs text-muted-foreground">{o.description}</span>}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <button type="button" onClick={() => onAnswer(list.length ? list : ['none'])} className="mt-3 min-h-12 w-full rounded-xl bg-foreground px-5 font-semibold text-background sm:w-auto">
          {list.length ? 'Update my result' : 'None of these'}
        </button>
      </div>
    </details>
  );
};

export default HealthCheck;
