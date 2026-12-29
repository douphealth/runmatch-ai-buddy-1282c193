/**
 * The phone's Back button inside the quiz.
 *
 * Every question gets its own entry in the browser's history, all with the same address, so Back goes to the question
 * before and not out of the app. An entry holds only the position of the question, never an answer.
 */
import { useCallback, useEffect, useRef } from 'react';

interface Place {
  /** Which start of the quiz this entry belongs to. */
  run: number;
  step: number;
  /** The question shown before this one; -1 is the start page. */
  from: number;
  /** How many entries this one lies after the start page. */
  depth: number;
}

const read = (state: unknown): Place | undefined => (state as { quiz?: Place } | null)?.quiz;
const write = (how: 'pushState' | 'replaceState', quiz: Place) => window.history[how]({ ...window.history.state, quiz }, '');

/** A jump inside the page ("Skip to content") also fires popstate. It is no step back. */
export const isJump = (e: PopStateEvent) => !e.state && !!window.location.hash;

/** `show` puts a question on the screen; -1 is the start page. */
export function useQuizHistory(show: (step: number) => void) {
  const run = useRef(0);

  // An entry of an earlier start (after a reload, or Back from the result) has no answers any more: go to the start page.
  const leaveOld = useCallback(() => {
    const here = read(window.history.state);
    if (here && here.run !== run.current) window.history.go(-here.depth);
  }, []);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if (isJump(e)) return;
      const here = read(e.state);
      show(here?.run === run.current ? here.step : -1);
      leaveOld();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [show, leaveOld]);

  const begin = useCallback(() => { run.current = Date.now(); }, []);

  const forward = useCallback((step: number) => {
    const here = read(window.history.state);
    const same = here?.run === run.current;
    // "Start again" inside the quiz takes over the entry it stands on.
    write(here && !same ? 'replaceState' : 'pushState', { run: run.current, step, from: same ? here.step : -1, depth: (here?.depth ?? 0) + (here && !same ? 0 : 1) });
    show(step);
  }, [show]);

  const back = useCallback((step: number) => {
    const here = read(window.history.state);
    if (here?.run === run.current) {
      if (here.from === step) window.history.back();
      else write('replaceState', { ...here, step }); // a question that was passed over
    }
    show(step);
  }, [show]);

  return { begin, forward, back, leaveOld };
}
