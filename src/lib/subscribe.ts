/**
 * Email sign-up. Posts to the gearuptofit.com Worker (cloudflare/worker.js), which holds the
 * Brevo key and adds the contact. Absolute URL so Lovable preview hosts work too (the Worker
 * allows them by CORS).
 */
import type { UTM } from '@/lib/utm';

export const SUBSCRIBE_URL = 'https://gearuptofit.com/shoe-finder/api/subscribe';

/** The results to email back: the results page path (`/results/<slug>?d=...`) and the top 3. */
export interface ReportPayload {
  path: string;
  picks: { name: string; url?: string }[];
}

export interface SubscribeBody {
  email: string;
  source: 'quiz_gate' | 'exit_popup' | 'inline_hero' | 'footer' | 'blog_inline';
  consent: true;
  firstName?: string;
  shoeCategory?: string;
  primaryShoe?: string;
  weeklyMileage?: number;
  injuries?: string[];
  utm?: UTM;
  report?: ReportPayload;
}

export interface SubscribeResult {
  /** True when the Worker emailed the report. */
  emailed: boolean;
}

/** Resolves when the contact is saved; throws with a short reason otherwise. */
export async function subscribe(body: SubscribeBody, fetchImpl: typeof fetch = fetch): Promise<SubscribeResult> {
  const timeout = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(15000)
    : undefined;
  const res = await fetchImpl(SUBSCRIBE_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: timeout,
  });
  let reply: { success?: boolean; error?: string; emailed?: boolean } | null = null;
  try { reply = await res.json(); } catch { /* not JSON */ }
  if (!res.ok || !reply?.success) throw new Error(reply?.error || `Sign-up failed (${res.status})`);
  return { emailed: reply.emailed === true };
}
