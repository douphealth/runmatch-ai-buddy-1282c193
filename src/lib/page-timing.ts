/**
 * Small helpers that keep optional work off the page's first seconds.
 * Browser-only; on the build-time renderer (no window) they run straight away.
 */

const SETTLE_DELAY_MS = 2000;
const FIRST_INPUT_EVENTS = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;

/** Runs `run` once: on the first user input, or when the browser is idle after load + a short delay. */
export function whenPageSettles(run: () => void): void {
  if (typeof window === 'undefined') { run(); return; }
  let done = false;
  const opts: AddEventListenerOptions = { passive: true, capture: true };
  const fire = () => {
    if (done) return;
    done = true;
    FIRST_INPUT_EVENTS.forEach((e) => window.removeEventListener(e, fire, opts));
    run();
  };
  FIRST_INPUT_EVENTS.forEach((e) => window.addEventListener(e, fire, opts));
  const afterLoad = () => {
    window.setTimeout(() => {
      if (typeof window==='undefined') return;
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      if (ric) ric(fire, { timeout: SETTLE_DELAY_MS });
      else fire();
    }, SETTLE_DELAY_MS);
  };
  if (document.readyState === 'complete') afterLoad();
  else window.addEventListener('load', afterLoad, { once: true });
}

/** Promise form of whenPageSettles. */
export const pageSettled = (): Promise<void> => new Promise((resolve) => whenPageSettles(resolve));

/**
 * Resolves when the element with `id` has at least one pixel on screen, or gets keyboard focus inside it.
 * Resolves at once when there is no such element or no IntersectionObserver (nothing to wait for).
 */
export function whenOnScreen(id: string): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve();
  const el = document.getElementById(id);
  if (!el || typeof IntersectionObserver === 'undefined') return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      io.disconnect();
      el.removeEventListener('focusin', finish, true);
      resolve();
    };
    // A section that only touches the bottom edge (zero visible height) does not count: the hero fills the
    // first screen, so the sections below it start exactly there.
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting && e.intersectionRect.height > 0)) finish();
    });
    io.observe(el);
    el.addEventListener('focusin', finish, true);
  });
}
