import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { answersFromSlug } from '@/lib/quiz-data';
import { buildRotation, buildShortlist } from '@/lib/shortlist';
import { hasSubscribed } from '@/components/EmailGate';
import Shortlist from './Shortlist';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const slug = 'neutral-10k-road-neutral';
const answers = { ...answersFromSlug(slug)!, injuries: ['knee'] };
let root: Root;
let host: HTMLDivElement;
const onDownload = vi.fn();
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });
const reply = (status: number, body: object) => vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  localStorage.clear();
  onDownload.mockReset();
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const picks = buildShortlist(answers).picks.map((p) => p.scored);
  act(() => root.render(<Shortlist answers={answers} slug={slug} picks={picks} rotation={buildRotation(answers)!} onDownload={onDownload} />));
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

const submit = async (email: string) => {
  (host.querySelector('input[type=email]') as HTMLInputElement).value = email;
  act(() => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await settle();
};

describe('email and PDF on the result page', () => {
  it('sends the report to the sign-up endpoint, without health answers', async () => {
    const f = reply(200, { success: true, emailed: true, reminderScheduled: true });
    vi.stubGlobal('fetch', f);
    await submit(' Runner@Example.com ');
    expect(f).toHaveBeenCalledTimes(1);
    const raw = String(f.mock.calls[0][1].body);
    const body = JSON.parse(raw);
    expect(body).toMatchObject({ email: 'runner@example.com', consent: true, source: 'quiz_gate', reminderKm: 500 });
    expect(body.report.path).toContain('/results/' + slug);
    expect(body.report.picks).toHaveLength(3);
    const inLink = atob(decodeURIComponent(body.report.path.split('?d=')[1]));
    expect(raw + inLink).not.toMatch(/knee|injur/i);
    expect(host.textContent).toContain('Sent to runner@example.com');
    expect(hasSubscribed()).toBe(true);
  });

  it('says so when the email was not sent, and does not call the visitor a subscriber', async () => {
    vi.stubGlobal('fetch', reply(502, { error: 'Subscription failed' }));
    await submit('runner@example.com');
    expect(host.textContent).toContain('could not confirm');
    expect(hasSubscribed()).toBe(false);
  });

  it('needs a ticked box for the emails, and none for the PDF', () => {
    const box = host.querySelector('input[type=checkbox]') as HTMLInputElement;
    expect(box.required).toBe(true);
    expect(box.checked).toBe(false);
    act(() => [...host.querySelectorAll('button')].find((b) => /get my pdf/i.test(b.textContent!))!.click());
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it('sits right under the answer, before the drawn shoe', () => {
    const page = readFileSync('src/pages/RunMatchResult.tsx', 'utf8');
    const at = (s: string) => page.indexOf(s);
    expect(at('id="top-match"')).toBeLessThan(at('<Shortlist'));
    expect(at('<Shortlist')).toBeLessThan(at('<ShoeMap'));
    expect(at('Get the PDF')).toBeLessThan(at('<Shop fit={fit} shoe={top.shoe}'));
  });
});
