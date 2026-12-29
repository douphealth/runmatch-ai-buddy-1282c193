import JumpLink from '@/components/JumpLink';
import { Gauge } from 'lucide-react';
import type { QuizAnswers } from '@/lib/quiz-data';
import { resolveShoeId, shoeDatabase, type Shoe } from '@/lib/shoe-database';
import { checkWear, formatDistance, formatIsoDate, wearMethodNote } from '@/lib/wear-check';
import { TIER_STYLE } from '@/lib/wear-tier-style';

interface WearCheckCardProps {
  answers: QuizAnswers;
  /** The #1 match, to point at it when the current pair is due. */
  topMatch?: Shoe;
}

/**
 * "How worn is your current pair?" Shown on the result page when the runner
 * named the shoe they run in and how far they have run in it. All numbers come
 * from lib/wear-check.ts (rule-based, no AI service).
 */
const WearCheckCard = ({ answers, topMatch }: WearCheckCardProps) => {
  if (!answers.currentShoe || !answers.currentShoeKm) return null;
  const id = resolveShoeId(answers.currentShoe);
  const shoe = shoeDatabase.find((s) => s.id === id);
  if (!shoe) return null;

  const wear = checkWear(shoe, answers.currentShoeKm, answers);
  const style = TIER_STYLE[wear.tier];
  const name = `${shoe.brand} ${shoe.model}`;
  const sameShoe = topMatch && topMatch.id === shoe.id;

  return (
    <section aria-labelledby="wear-check-title" className={`glass rounded-2xl p-5 md:p-6 border ${style.border}`}>
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-xl ${style.bg} border ${style.border} flex items-center justify-center flex-shrink-0`}>
          <Gauge className={`w-5 h-5 ${style.text}`} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Wear check · your current pair</p>
          <h2 id="wear-check-title" className="text-lg md:text-xl font-bold leading-snug">
            {name}: <span className={style.text}>{style.name}</span>
          </h2>
        </div>
      </div>

      <div className="mt-4" aria-hidden="true">
        <div className="relative h-2.5 rounded-full bg-secondary/60 overflow-hidden">
          <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${Math.min(100, wear.wearPct)}%` }} />
          <span className="absolute inset-y-0 left-[70%] w-px bg-background/80" />
          <span className="absolute inset-y-0 left-[90%] w-px bg-background/80" />
        </div>
        <div className="relative h-4 text-[10px] text-muted-foreground mt-1">
          <span className="absolute left-0">New</span>
          <span className="absolute left-[70%] -translate-x-1/2">70%</span>
          <span className="absolute left-[90%] -translate-x-1/2">90%</span>
        </div>
        <p className="text-[10px] text-muted-foreground">Order the next pair at 70%. Replace at 90%.</p>
      </div>

      <dl className="grid grid-cols-3 gap-2 mt-4 text-center">
        <div className="rounded-xl bg-card/40 border border-border/50 p-2.5">
          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Worn</dt>
          <dd className={`text-lg md:text-xl font-bold ${style.text}`}>~{wear.wearPct}%</dd>
        </div>
        <div className="rounded-xl bg-card/40 border border-border/50 p-2.5">
          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Left</dt>
          <dd className="text-sm md:text-base font-bold">{wear.remainingKm > 0 ? formatDistance(wear.remainingKm) : 'None'}</dd>
        </div>
        <div className="rounded-xl bg-card/40 border border-border/50 p-2.5">
          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Replace by</dt>
          <dd className="text-sm md:text-base font-bold">
            {wear.tier === 'red' ? 'Now' : wear.replaceBy ? formatIsoDate(wear.replaceBy) : 'When it feels flat'}
          </dd>
        </div>
      </dl>

      <p className="text-sm text-foreground/90 mt-4 leading-relaxed">{wear.advice}</p>

      {wear.tier !== 'green' && topMatch && (
        <p className="text-sm mt-2">
          <JumpLink to="top-match" className="text-primary font-semibold hover:underline">
            {sameShoe
              ? `Your first pick is the same shoe: a fresh pair keeps the ride you know.`
              : `See your first pick, the ${topMatch.brand} ${topMatch.model}.`}
          </JumpLink>
        </p>
      )}

      <p className="text-[11px] text-muted-foreground mt-3 leading-relaxed">{wearMethodNote(wear)}</p>
    </section>
  );
};

export default WearCheckCard;
