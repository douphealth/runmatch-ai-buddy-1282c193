import { useState } from 'react';
import { Download, Mail } from 'lucide-react';
import { markSubscribed } from '@/components/EmailGate';
import { track } from '@/lib/analytics';
import { encodeAnswers, type QuizAnswers } from '@/lib/quiz-data';
import type { ScoredShoe, ShoeRotation } from '@/lib/scoring-engine';
import { APP_ORIGIN } from '@/lib/site-config';
import { SUBSCRIBE_URL } from '@/lib/subscribe';
import { getUTM } from '@/lib/utm';

interface Props {
  answers: QuizAnswers;
  slug: string;
  picks: ScoredShoe[];
  rotation: ShoeRotation;
  /** Builds and downloads the PDF. It never depends on an email. */
  onDownload: () => void;
}

/** Right under the answer: send the result by email, or take the PDF. Both have to be found without scrolling past the picks. */
export default function Shortlist({ answers, slug, picks, rotation, onDownload }: Props) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const path = '/results/' + slug + '?d=' + encodeURIComponent(encodeAnswers(answers));
  const resultsUrl = APP_ORIGIN + path;
  const top = picks[0]?.shoe;

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const email = String(new FormData(form).get('email') ?? '').trim().toLowerCase();
    const endpoint = import.meta.env.VITE_EMAIL_WEBHOOK_URL || SUBSCRIBE_URL;
    const utm = getUTM();
    const payload = {
      email,
      consent: true,
      source: 'quiz_gate',
      resultsUrl,
      utm: { source: utm?.source, medium: utm?.medium, campaign: utm?.campaign },
      primaryShoe: top ? `${top.brand} ${top.model}` : undefined,
      shoeCategory: top?.category,
      matchedSlugs: picks.slice(0, 3).map((p) => p.shoe.id),
      rotation: Object.fromEntries(Object.entries(rotation).map(([k, v]) => [k, v?.shoe.id ?? null])),
      weeklyMileage: answers.weeklyMileage,
      reminderKm: 500,
      report: { path, picks: picks.slice(0, 3).map(({ shoe }) => ({ name: shoe.brand + ' ' + shoe.model })) },
    };
    setBusy(true);
    setMsg('Sending…');
    try {
      const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(20000) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false || data.emailed === false) throw Error();
      markSubscribed(email);
      track.emailCapture({ source: 'quiz_gate', shoeCategory: top?.category, marketingConsent: true });
      setMsg(`Sent to ${email}. Look in spam if it is not there in a few minutes.${data.reminderScheduled ? ' Your mileage reminder is set.' : ''}`);
      setSent(true);
      form.reset();
    } catch {
      setMsg('We could not confirm it was sent. Try again, or download the PDF.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="keep" aria-labelledby="keep-title" className="scroll-mt-20 rounded-3xl border border-primary/50 bg-card p-5 md:p-9">
      <h2 id="keep-title" className="text-2xl font-bold leading-tight md:text-3xl">Keep your result</h2>
      <div className="mt-4 grid gap-7 md:grid-cols-[1.35fr_1fr] md:gap-10">
        <form onSubmit={send} className="space-y-3">
          <h3 className="flex items-center gap-2 text-lg font-bold"><Mail className="h-5 w-5 text-primary" aria-hidden /> Email it to me</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">Your picks, a fit check for the shop and a link to your PDF{answers.weeklyMileage ? ', then one reminder near 500 km to check the soles' : ''}.</p>
          <input id="keep-email" className="shortlist-email" aria-label="Email address" placeholder="you@example.com" autoComplete="email" name="email" type="email" required maxLength={254} />
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-relaxed text-muted-foreground">
            <input type="checkbox" name="consent" required className="mt-1 h-5 w-5 flex-shrink-0 accent-primary" />
            <span>
              Send me this report and running tips from GearUpToFit. I can unsubscribe at any time. See the{' '}
              <a href="https://gearuptofit.com/privacy-policy/" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-foreground">privacy policy</a>.
            </span>
          </label>
          <button disabled={busy} className="min-h-12 w-full rounded-xl bg-primary px-6 font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-70 sm:w-auto">
            {busy ? 'Sending…' : sent ? 'Send it again' : 'Email me my result'}
          </button>
          <p role="status" className="text-sm font-medium">{msg}</p>
        </form>

        <div className="space-y-3 border-t border-border/60 pt-6 md:border-l md:border-t-0 md:pl-10 md:pt-0">
          <h3 className="flex items-center gap-2 text-lg font-bold"><Download className="h-5 w-5 text-primary" aria-hidden /> Download the PDF</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">Your picks side by side, how they differ, a try-on checklist and a shoe log to print.</p>
          <button type="button" onClick={onDownload} className="min-h-12 w-full rounded-xl border-2 border-primary px-6 font-bold hover:bg-primary/10 sm:w-auto">Get my PDF</button>
          <button
            type="button"
            className="block min-h-11 text-sm font-semibold underline underline-offset-4"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(resultsUrl);
                setCopied(true);
              } catch {
                window.prompt('Copy your link', resultsUrl);
              }
            }}
          >
            {copied ? 'Link copied' : 'Or copy my results link'}
          </button>
        </div>
      </div>
      <p className="mt-5 text-xs leading-relaxed text-muted-foreground">Emails are sent through Brevo. The link holds your answers about terrain, use, feel, fit, brands and budget. It never holds your health answers. Fit measurements and the optional tie preference stay on this page. Your link may reopen a broader list.</p>
    </section>
  );
}
