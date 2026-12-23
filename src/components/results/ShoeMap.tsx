/**
 * "Touch the shoe": a drawing of the recommended shoe where every part shows the answer that shaped it, how much that
 * answer counted, and which shoe a different answer would have led to. The drawing is made from the shoe's own numbers
 * and changes shape when another shoe is compared.
 *
 * Keyboard and screen readers use the row of buttons; the drawing repeats them for touch and mouse and is hidden from
 * assistive technology. With reduced motion the shape changes at once.
 */
import { useId, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, RotateCcw } from 'lucide-react';
import type { QuizAnswers } from '@/lib/quiz-data';
import { describeChange, getShoeParts, shoeShape, type PartId } from '@/lib/shoe-map';
import type { Shoe } from '@/lib/shoe-database';
import type { AnswerKey, ShortlistPick, WhatIf } from '@/lib/shortlist';

interface ShoeMapProps {
  answers: QuizAnswers;
  first: ShortlistPick;
  second?: ShortlistPick;
  changes: WhatIf[];
  /** Re-run the result with one answer changed. */
  onChangeAnswer: (key: AnswerKey, value: string) => void;
}

const RED = 'hsl(1 76% 56%)';
const DOTS: Record<PartId, (s: ReturnType<typeof shoeShape>) => [number, number]> = {
  sole: () => [330, 294],
  foam: (s) => [410, (s.foreTop + 288) / 2],
  heel: (s) => [128, (s.heelTop + 288) / 2],
  toes: (s) => [508, s.foreTop - 30],
  side: (s) => [222, (s.heelTop + s.foreTop) / 2 - 14],
  job: (s) => [168, s.heelTop - 56],
};
const nameOf = (s: Shoe) => `${s.brand} ${s.model}`;

const ShoeMap = ({ answers, first, second, changes, onChangeAnswer }: ShoeMapProps) => {
  const uid = useId().replace(/:/g, '');
  const reduce = useReducedMotion();
  const [part, setPart] = useState<PartId>('foam');
  const [other, setOther] = useState<Shoe | null>(null);

  const firstShoe = first.scored.shoe;
  const shown = other ?? firstShoe;
  const parts = useMemo(() => getShoeParts(first.scored, answers), [first, answers]);
  const active = parts.find((p) => p.id === part)!;
  const shape = useMemo(() => shoeShape(shown), [shown]);
  const morph = { duration: reduce ? 0 : 0.55, ease: [0.3, 0.7, 0.2, 1] as [number, number, number, number] };
  const options = changes.filter((c) => active.keys.includes(c.key));
  const top = Math.max(...parts.map((p) => p.points));
  const lit = (id: PartId) => part === id;
  const fade = (id: PartId) => ({ opacity: lit(id) || part === 'job' ? 1 : 0.5, transition: 'opacity .25s', cursor: 'pointer' });

  const region = (id: PartId) => ({ onClick: () => setPart(id), style: fade(id) });

  return (
    <section aria-labelledby={`${uid}-title`} data-testid="shoe-map" className="rounded-3xl border border-border/60 bg-card p-4 sm:p-6 md:p-9">
      <h2 id={`${uid}-title`} className="text-2xl font-bold leading-tight md:text-4xl">Touch the shoe. See which answer shaped it.</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
        Drawn from the numbers of the {nameOf(shown)}: foam, heel height, sole and support. It is a diagram, not a photo.
      </p>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.25fr_1fr] lg:items-start lg:gap-8">
        <div>
          {second && (
            <div role="group" aria-label="Which shoe to draw" className="mb-3 inline-flex max-w-full flex-wrap gap-1 rounded-2xl bg-secondary/60 p-1">
              {[{ label: 'First pick', shoe: null }, { label: 'Second option', shoe: second.scored.shoe }].map((o) => {
                const on = (o.shoe?.id ?? firstShoe.id) === shown.id;
                return (
                  <button key={o.label} type="button" aria-pressed={on} onClick={() => setOther(o.shoe)} className={`min-h-11 rounded-xl px-4 text-sm font-semibold transition-colors ${on ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'}`}>
                    {o.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="relative overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_35%,hsl(220_16%_19%),hsl(220_20%_8%)_72%)]">
            <svg viewBox="40 60 590 270" className="block w-full select-none" aria-hidden="true" focusable="false">
              <defs>
                <linearGradient id={`${uid}-foam`} x1="0" x2="1" y1="0" y2="1">
                  <stop offset="0" stopColor="hsl(1 88% 66%)" />
                  <stop offset="1" stopColor="hsl(1 78% 42%)" />
                </linearGradient>
                <linearGradient id={`${uid}-upper`} x1="0" x2="0.35" y1="0" y2="1">
                  <stop offset="0" stopColor="hsl(220 14% 46%)" />
                  <stop offset="1" stopColor="hsl(220 18% 22%)" />
                </linearGradient>
                <pattern id={`${uid}-mesh`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
                  <circle cx="4.5" cy="4.5" r="1.3" fill="hsl(220 20% 12%)" opacity=".55" />
                </pattern>
                <clipPath id={`${uid}-front`}><rect x="400" y="0" width="240" height="340" /></clipPath>
              </defs>

              <ellipse cx="335" cy="309" rx="262" ry="9" fill="#000" opacity=".5" />

              {/* upper = the whole shoe, "the job" */}
              <g {...region('job')}>
                <motion.path initial={false} animate={{ d: shape.upper }} transition={morph} fill={`url(#${uid}-upper)`} stroke={lit('job') ? RED : 'hsl(220 12% 60%)'} strokeWidth={lit('job') ? 4 : 1.5} />
                <motion.path initial={false} animate={{ d: shape.upper }} transition={morph} fill={`url(#${uid}-mesh)`} />
              </g>
              {/* toe box: the front of the same outline */}
              <g {...region('toes')} clipPath={`url(#${uid}-front)`}>
                <motion.path initial={false} animate={{ d: shape.upper }} transition={morph} fill={lit('toes') ? 'hsl(1 76% 56% / .38)' : 'transparent'} stroke={lit('toes') ? RED : 'none'} strokeWidth="4" />
              </g>
              {shape.laces.map((d, i) => (
                <motion.path key={i} initial={false} animate={{ d }} transition={morph} fill="none" stroke="hsl(0 0% 92%)" strokeWidth="6" strokeLinecap="round" opacity={lit('job') ? 1 : 0.55} pointerEvents="none" />
              ))}
              {/* side support */}
              <g {...region('side')}>
                <motion.path
                  initial={false}
                  animate={{ d: shape.rail }}
                  transition={morph}
                  fill={shape.support ? 'hsl(38 92% 55%)' : lit('side') ? 'hsl(1 76% 56% / .3)' : 'hsl(220 14% 60% / .12)'}
                  stroke={lit('side') ? RED : 'hsl(220 12% 72%)'}
                  strokeWidth={lit('side') ? 4 : 2}
                  strokeDasharray={shape.support ? undefined : '7 7'}
                />
              </g>
              {/* foam */}
              <g {...region('foam')}>
                <motion.path initial={false} animate={{ d: shape.midsole }} transition={morph} fill={`url(#${uid}-foam)`} stroke={lit('foam') ? '#fff' : 'none'} strokeWidth="3.5" />
              </g>
              {/* heel ruler */}
              <g {...region('heel')}>
                <rect x="64" y={shape.heelTop - 8} width="96" height={296 - shape.heelTop} fill="transparent" />
                <motion.path initial={false} animate={{ d: `M 60 ${shape.heelTop} L 60 288 M 52 ${shape.heelTop} L 68 ${shape.heelTop} M 52 288 L 68 288` }} transition={morph} fill="none" stroke={lit('heel') ? '#fff' : 'hsl(220 10% 62%)'} strokeWidth={lit('heel') ? 4 : 2} />
                <motion.path initial={false} animate={{ d: `M 68 ${shape.foreTop} L 604 ${shape.foreTop}` }} transition={morph} fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="4 7" opacity={lit('heel') ? 0.9 : 0} />
              </g>
              {/* sole */}
              <g {...region('sole')}>
                <motion.path initial={false} animate={{ d: shape.outsole }} transition={morph} fill="hsl(220 16% 28%)" stroke={lit('sole') ? RED : 'hsl(220 12% 48%)'} strokeWidth={lit('sole') ? 4 : 1.5} strokeLinejoin="round" />
              </g>

              {parts.map((p) => {
                const [x, y] = DOTS[p.id](shape);
                const on = lit(p.id);
                return (
                  <motion.g key={p.id} initial={false} animate={{ x, y }} transition={morph} onClick={() => setPart(p.id)} style={{ cursor: 'pointer' }}>
                    <circle r="26" fill="transparent" />
                    <circle r={on ? 13 : 9} fill={on ? '#fff' : 'hsl(220 20% 7% / .75)'} stroke="#fff" strokeWidth="2.5" />
                    {on && <circle r="5" fill={RED} />}
                  </motion.g>
                );
              })}
            </svg>
          </div>
          <p aria-live="polite" className="mt-2 min-h-10 text-sm text-muted-foreground">
            {other ? <><strong className="text-foreground">{nameOf(other)}</strong> next to the first pick: {describeChange(firstShoe, other).toLowerCase()}.</> : <><strong className="text-foreground">{nameOf(firstShoe)}</strong>, our first pick.</>}
          </p>
        </div>

        <div>
          <div role="group" aria-label="Parts of the shoe" className="grid grid-cols-3 gap-2">
            {parts.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={part === p.id}
                aria-controls={`${uid}-panel`}
                onClick={() => setPart(p.id)}
                className={`min-h-14 rounded-xl border px-1.5 py-2 text-[13px] font-semibold leading-tight transition-colors sm:text-sm ${part === p.id ? 'border-primary bg-primary/15 text-foreground' : 'border-border bg-background/40 text-muted-foreground hover:border-primary/50 hover:text-foreground'}`}
              >
                {p.name}
                <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${(p.points / top) * 100}%` }} />
                </span>
              </button>
            ))}
          </div>

          <div id={`${uid}-panel`} aria-live="polite" className="mt-4">
            <h3 className="text-xl font-bold">{active.name}</h3>
            <dl className="mt-2 space-y-2 text-sm md:text-base">
              <div className="flex gap-3"><dt className="w-20 flex-shrink-0 text-muted-foreground">You said</dt><dd className="font-semibold">{active.said}</dd></div>
              <div className="flex gap-3"><dt className="w-20 flex-shrink-0 text-muted-foreground">It has</dt><dd className="font-semibold">{active.has}</dd></div>
              <div className="flex gap-3"><dt className="w-20 flex-shrink-0 text-muted-foreground">Counts</dt><dd className="font-semibold">{active.points ? `${active.points} of 100 points` : 'Nothing. Shown so you know'}</dd></div>
            </dl>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{active.why}</p>
          </div>

          {options.length > 0 && (
            <div className="mt-4">
              <h4 className="font-sans text-sm font-semibold">What would change the answer</h4>
              <ul className="mt-2 space-y-2">
                {options.map((c) => (
                  <li key={c.key + c.value}>
                    {c.shoe ? (
                      <div className="flex items-stretch gap-1 rounded-xl border border-border bg-background/40">
                        <button type="button" aria-pressed={other?.id === c.shoe.id} onClick={() => setOther(other?.id === c.shoe!.id ? null : c.shoe!)} className="min-h-12 flex-1 rounded-l-xl px-3 py-2 text-left text-sm leading-snug hover:bg-secondary/50">
                          {c.text}: <strong>{nameOf(c.shoe)}</strong>
                          <span className="block text-xs text-muted-foreground">{other?.id === c.shoe.id ? 'Drawn now. Tap to go back' : 'Tap to draw it'}</span>
                        </button>
                        <button type="button" onClick={() => onChangeAnswer(c.key, c.value)} aria-label={`Change my answer. ${c.text}`} title="Change my answer to this" className="flex min-w-12 items-center justify-center rounded-r-xl border-l border-border hover:bg-primary hover:text-primary-foreground">
                          <ArrowRight className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    ) : (
                      <p className="rounded-xl border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground">{c.text}: same first pick.</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {other && (
            <button type="button" onClick={() => setOther(null)} className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">
              <RotateCcw className="h-4 w-4" aria-hidden /> Back to our first pick
            </button>
          )}
        </div>
      </div>
      <p className="mt-4 border-t border-border/60 pt-4 text-xs leading-relaxed text-muted-foreground">
        The points left over are for budget and brand{answers.currentShoe ? ', and for how close a shoe is to the one you own' : ''}. No study has tested our exact points; they follow the research listed further down.
      </p>
    </section>
  );
};

export default ShoeMap;
