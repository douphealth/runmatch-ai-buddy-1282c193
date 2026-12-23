/**
 * Health answers live here and nowhere else.
 *
 * They are kept in memory and in sessionStorage, which belongs to one browser tab and is emptied when it closes, so a
 * reload of the result page still shows the right safety advice. They are never written to a URL, to localStorage, to
 * an analytics event or to a request.
 *
 * This module also cleans up after the previous version, which put them in `?d=` links and in localStorage.
 */
import { cleanHealthAnswers } from './quiz-data';

const KEY = 'runmatch.health.v1';
/** Keys whose stored value could hold health answers from the previous version. */
const LINK_STORES = ['runmatch.saved.v1', 'runmatch-garage-v1'];
const OLD_PROGRESS = 'runmatch.progress.v1';

let memory: string[] | null = null;

const session = (): Storage | null => {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

/** null = this visitor has not answered in this tab (for example, they opened a shared link). */
export function getHealthAnswers(): string[] | null {
  if (memory) return memory;
  try {
    const raw = session()?.getItem(KEY);
    if (!raw) return null;
    memory = cleanHealthAnswers(JSON.parse(raw));
    return memory;
  } catch {
    return null;
  }
}

export function setHealthAnswers(list: string[]): void {
  memory = cleanHealthAnswers(list);
  try {
    session()?.setItem(KEY, JSON.stringify(memory));
  } catch {
    /* private mode: memory is enough for this visit */
  }
}

export function clearHealthAnswers(): void {
  memory = null;
  try {
    session()?.removeItem(KEY);
  } catch {
    /* nothing stored */
  }
}

/** Returns the `d` payload without health answers, or the same string when there is nothing to remove. */
export function scrubPayload(encoded: string): string {
  try {
    const parsed = JSON.parse(atob(encoded.replace(/ /g, '+')));
    if (!parsed || typeof parsed !== 'object' || !('injuries' in parsed)) return encoded;
    delete parsed.injuries;
    return btoa(JSON.stringify(parsed));
  } catch {
    return encoded;
  }
}

/** Same, for a path or a full URL that may contain `?d=`. */
export function scrubUrl(url: string): string {
  return url.replace(/([?&]d=)([^&#]+)/, (_all, lead: string, d: string) => {
    let raw = d;
    try {
      raw = decodeURIComponent(d);
    } catch {
      /* keep as it is */
    }
    const clean = scrubPayload(raw);
    return clean === raw ? lead + d : lead + encodeURIComponent(clean);
  });
}

/**
 * Runs once, before analytics and before React. Rewrites an old link in the address bar and removes health answers
 * that the previous version saved on this device.
 */
export function purgeLegacyHealthData(): void {
  if (typeof window === 'undefined') return;
  try {
    const { pathname, search, hash } = window.location;
    const clean = scrubUrl(search);
    if (clean !== search) window.history.replaceState(window.history.state, '', pathname + clean + hash);
  } catch {
    /* the page still ignores them when it reads the link */
  }
  try {
    const store = window.localStorage;
    store.removeItem(OLD_PROGRESS);
    for (const key of LINK_STORES) {
      const raw = store.getItem(key);
      if (!raw || !raw.includes('d=')) continue;
      const walk = (v: unknown): unknown =>
        typeof v === 'string' ? scrubUrl(v)
          : Array.isArray(v) ? v.map(walk)
            : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v;
      store.setItem(key, JSON.stringify(walk(JSON.parse(raw))));
    }
  } catch {
    /* storage blocked: nothing was saved either */
  }
}
