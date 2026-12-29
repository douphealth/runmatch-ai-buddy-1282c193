/**
 * A first answer that comes with a link from an article: /shoe-finder/#start=terrain:trail
 *
 * It is a fragment on purpose: the browser never sends it to a server, and search engines see one address, not many.
 * Only the harmless questions below are accepted. Health answers, brand, budget and the current shoe are never read
 * from a link, whatever it says. "#start" on its own opens the quiz at question 1.
 */
import { quizSteps, type QuizAnswers } from './quiz-data';

const ALLOWED = ['terrain', 'paceGoal', 'weeklyMileage', 'distance', 'feel', 'footType'] as const;
export type StartKey = (typeof ALLOWED)[number];
export interface ArticleStart {
  id?: StartKey;
  answers: Partial<QuizAnswers>;
}

export function parseArticleStart(hash: string): ArticleStart | null {
  if (hash === '#start') return { answers: {} };
  const m = /^#start=([A-Za-z]{1,20}):([a-z0-9-]{1,20})$/.exec(hash);
  if (!m) return null;
  const id = ALLOWED.find((k) => k === m[1]);
  const step = quizSteps.find((s) => s.id === id);
  if (!id || !step) return null;
  if (step.type === 'slider' && step.sliderConfig) {
    const n = Number(m[2]);
    const { min, max, step: by } = step.sliderConfig;
    return /^\d{1,3}$/.test(m[2]) && n >= min && n <= max && n % by === 0 ? { id, answers: { [id]: n } } : null;
  }
  return step.type === 'single' && step.options?.some((o) => o.value === m[2]) ? { id, answers: { [id]: m[2] } } : null;
}

let pending: ArticleStart | null = null;

/** Runs once, before analytics: reads the answer and takes it out of the address bar, so a reload or a shared link is clean. */
export function captureArticleStart(): void {
  if (typeof window === 'undefined' || !/^#start(=|$)/.test(window.location.hash)) return;
  pending = parseArticleStart(window.location.hash);
  try {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  } catch {
    /* the address keeps the fragment; nothing else changes */
  }
}

/** The answer, once. */
export function takeArticleStart(): ArticleStart | null {
  const p = pending;
  pending = null;
  return p;
}
