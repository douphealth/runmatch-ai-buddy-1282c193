import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { shoeDatabase, type Shoe } from '@/lib/shoe-database';
import { CURRENT_SHOE_ISSUES, getNewerVersion } from '@/lib/shoe-insights';
import type { QuizAnswers } from '@/lib/quiz-data';
import { checkWear, kmToMi, miToKm, MAX_SHOE_KM } from '@/lib/wear-check';
import { TIER_STYLE } from '@/lib/wear-tier-style';

interface CurrentShoePickerProps {
  answers: QuizAnswers;
  setAnswer: (key: string, value: string | number | string[]) => void;
}

const label = (s: Shoe) => `${s.brand} ${s.model}`;

const PRESETS_KM = [150, 300, 450, 600, 800];

/** "How far have you run in them?" plus a live wear verdict (rule-based, see lib/wear-check.ts). */
const ShoeDistance = ({ shoe, answers, setAnswer }: { shoe: Shoe } & CurrentShoePickerProps) => {
  const [unit, setUnit] = useState<'km' | 'mi'>('km');
  const km = answers.currentShoeKm ?? 0;
  const shown = km > 0 ? Math.round(unit === 'km' ? km : kmToMi(km)) : '';
  const wear = km > 0 ? checkWear(shoe, km, answers) : null;
  const style = wear ? TIER_STYLE[wear.tier] : null;
  const setKm = (value: number) => setAnswer('currentShoeKm', value > 0 ? Math.min(MAX_SHOE_KM, Math.round(value)) : 0);

  return (
    <div className="glass rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="current-shoe-distance" className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
          How far have you run in them? (optional)
        </label>
        <div className="flex rounded-full border border-border/60 p-0.5 text-xs" role="group" aria-label="Distance unit">
          {(['km', 'mi'] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUnit(u)}
              aria-pressed={unit === u}
              className={`px-2.5 py-1 rounded-full transition ${unit === u ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {u}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Input
          id="current-shoe-distance"
          type="number"
          inputMode="numeric"
          min={0}
          max={unit === 'km' ? MAX_SHOE_KM : Math.round(kmToMi(MAX_SHOE_KM))}
          placeholder={unit === 'km' ? 'e.g. 400' : 'e.g. 250'}
          value={shown}
          onChange={(e) => {
            const v = Number(e.target.value);
            setKm(Number.isFinite(v) ? (unit === 'km' ? v : miToKm(v)) : 0);
          }}
          className="h-11 text-base bg-card/50 border-border/50 rounded-xl focus:border-primary"
        />
        <span className="text-sm text-muted-foreground w-6">{unit}</span>
      </div>
      <div className="flex flex-wrap gap-1.5" aria-label="Quick picks">
        {PRESETS_KM.map((p) => {
          const value = unit === 'km' ? p : Math.round(kmToMi(p) / 25) * 25;
          return (
            <button
              key={p}
              type="button"
              onClick={() => setKm(unit === 'km' ? value : miToKm(value))}
              className="px-3 py-1 rounded-full border border-border/50 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground transition"
            >
              ~{value} {unit}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-muted-foreground">
        Not sure? Your Strava or Garmin Connect gear page shows it, or multiply your weekly distance by the weeks you have had them.
      </p>
      {wear && style && (
        <div className={`rounded-xl border ${style.border} ${style.bg} p-3`} role="status" aria-live="polite">
          <p className={`text-sm font-semibold flex items-center gap-2 ${style.text}`}>
            <span className={`w-2 h-2 rounded-full ${style.dot}`} aria-hidden="true" />
            {style.name} · {wear.headline}
          </p>
          <p className="text-xs text-foreground/80 mt-1">{wear.advice}</p>
        </div>
      )}
    </div>
  );
};

/** Newest first, then alphabetical, so popular current-gen shoes surface before search. */
const SORTED = [...shoeDatabase].sort((a, b) => b.year - a.year || label(a).localeCompare(label(b)));

/**
 * Optional quiz step: "a shoe you already know". Selecting one adds a
 * "rides like my current shoe" factor and, together with what the runner
 * dislikes about it, reshapes the ranking. Skipping leaves scoring unchanged.
 */
const CurrentShoePicker = ({ answers, setAnswer }: CurrentShoePickerProps) => {
  const [query, setQuery] = useState('');
  const selected = answers.currentShoe ? shoeDatabase.find((s) => s.id === answers.currentShoe) : undefined;
  const issues = answers.currentShoeIssues ?? [];

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? SORTED.filter((s) => label(s).toLowerCase().includes(q) || s.model.toLowerCase().includes(q))
      : SORTED;
    return list.slice(0, 8);
  }, [query]);

  const toggleIssue = (value: string) => {
    if (value === 'none') {
      setAnswer('currentShoeIssues', issues.includes('none') ? [] : ['none']);
      return;
    }
    const without = issues.filter((i) => i !== 'none');
    setAnswer('currentShoeIssues', without.includes(value) ? without.filter((i) => i !== value) : [...without, value]);
  };

  const newer = selected ? getNewerVersion(selected) : undefined;

  return (
    <div className="space-y-5">
      {selected ? (
        <div className="glass rounded-2xl p-4 flex items-center justify-between gap-3 border border-primary/30">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Your current shoe</p>
            <p className="font-bold truncate">{label(selected)}</p>
            {newer && (
              <p className="text-xs text-muted-foreground mt-0.5">
                Note: a newer version, the {label(newer)}, is in our database and will be considered.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setAnswer('currentShoe', '');
              setAnswer('currentShoeIssues', []);
              setAnswer('currentShoeKm', 0);
            }}
            className="shrink-0 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground border border-border/50 rounded-full px-3 py-1.5"
            aria-label={`Remove ${label(selected)}`}
          >
            <X className="w-3 h-3" /> Change
          </button>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${shoeDatabase.length} shoes, e.g. "Pegasus" or "Ghost"`}
              aria-label="Search running shoes"
              className="pl-11 h-12 md:h-14 text-base bg-card/50 border-border/50 rounded-xl focus:border-primary"
            />
          </div>
          <ul className="grid gap-2" role="listbox" aria-label="Matching shoes">
            {matches.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => setAnswer('currentShoe', s.id)}
                  className="w-full flex items-center justify-between gap-3 text-left p-3 rounded-xl border border-border/50 bg-card/30 hover:border-primary/40 hover:bg-card/60 transition-all"
                >
                  <span className="font-semibold text-sm truncate">{label(s)}</span>
                  <span className="text-xs text-muted-foreground shrink-0">{s.year}</span>
                </button>
              </li>
            ))}
            {matches.length === 0 && (
              <li className="text-center text-sm text-muted-foreground py-4 glass rounded-xl">
                No match. You can skip this step.
              </li>
            )}
          </ul>
          <p className="text-xs text-muted-foreground text-center">
            Don&rsquo;t see yours, or starting from scratch? Just continue. This step is optional.
          </p>
        </>
      )}

      {selected && <ShoeDistance shoe={selected} answers={answers} setAnswer={setAnswer} />}

      {selected && (
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-3 font-medium">
            Anything you&rsquo;d change about it? (optional)
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {CURRENT_SHOE_ISSUES.map((opt) => {
              const on = issues.includes(opt.value);
              return (
                <motion.button
                  key={opt.value}
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => toggleIssue(opt.value)}
                  aria-pressed={on}
                  className={`relative text-left p-3 rounded-xl border-2 text-sm transition-all ${
                    on ? 'border-primary bg-primary/10' : 'border-border/50 bg-card/40 hover:border-primary/40'
                  }`}
                >
                  {opt.label}
                  {on && <Check className="absolute top-2.5 right-2.5 w-4 h-4 text-primary" />}
                </motion.button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default CurrentShoePicker;
