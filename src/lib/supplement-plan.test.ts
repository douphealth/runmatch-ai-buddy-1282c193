import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../../cloudflare/worker.js';
import { ITEMS, checkInEmail, planEmail, planToken, readPlan } from '../../cloudflare/supplement-plan.js';

const U = 'https://gearuptofit.com/shoe-finder/api/supplement-plan';
const good = { email: ' Me@Example.com ', consent: true, mode: 'plan', ids: ['vitamin_d', 'b12'] };
let calls: { url: string; body: any }[] = [];
let status = 201;
let ip = 0;
let box: { allow: boolean; scheduled: string[]; cancelled: number; names: string[] };
const env = () => ({ BREVO_API_KEY: 'k', REMINDERS: { idFromName: (n: string) => (box.names.push(n), n), get: () => ({ allowPlan: async () => box.allow, schedulePlan: async (e: string) => void box.scheduled.push(e), cancelPlan: async () => void box.cancelled++ }) } });
const post = (b: unknown, origin = 'https://gearuptofit.com') => worker.fetch(new Request(U, { method: 'POST', headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': '10.9.0.' + ip++ }, body: JSON.stringify(b) }), env() as never, {} as never);
beforeEach(() => {
  calls = []; status = 201; box = { allow: true, scheduled: [], cancelled: 0, names: [] };
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => { calls.push({ url, body: JSON.parse(String(init.body)) }); return new Response('{}', { status }); });
});
afterEach(() => vi.unstubAllGlobals());

describe('Supplement Match email', () => {
  it('sends the list, schedules one check-in and saves no contact', async () => {
    const r = await post(good);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ success: true, checkIn: true });
    expect(calls.map((c) => c.url)).toEqual(['https://api.brevo.com/v3/smtp/email']);
    expect(calls[0].body.to[0].email).toBe('me@example.com');
    expect(calls[0].body.sender.name).toContain('Supplement Match');
    expect(calls[0].body.htmlContent).toContain('Vitamin B12');
    expect(box.scheduled).toEqual(['me@example.com']);
  });
  it('adds the address to the tips list only when asked, with nothing about supplements', async () => {
    await post({ ...good, tips: true });
    expect(calls).toHaveLength(2);
    expect(calls[1].url).toBe('https://api.brevo.com/v3/contacts');
    expect(JSON.stringify(calls[1].body)).not.toMatch(/vitamin|b12|plan"/i);
  });
  it('names no supplement for people who should ask first', async () => {
    await post({ ...good, mode: 'checklist' });
    expect(calls[0].body.htmlContent).not.toMatch(/Vitamin|B12/);
    expect(calls[0].body.htmlContent).toContain('Questions to ask');
  });
  it('ignores unknown ids and extra fields', () => {
    expect(readPlan({ ...good, ids: ['vitamin_d', '<b>x</b>', '__proto__', 'constructor', 'vitamin_d'], pregnancy: 'yes' })).toEqual({ email: 'me@example.com', mode: 'plan', ids: ['vitamin_d'], tips: false });
  });
  it('refuses other sites, no consent, a bad address, a bad mode and too many emails', async () => {
    expect((await post(good, 'https://evil.com')).status).toBe(403);
    expect((await post({ ...good, consent: false })).status).toBe(400);
    expect((await post({ ...good, email: 'x' })).status).toBe(400);
    expect((await post({ ...good, mode: 'toString' })).status).toBe(400);
    box.allow = false;
    expect((await post(good)).status).toBe(429);
    expect(calls).toHaveLength(0);
  });
  it('says so when the email does not go out, and schedules nothing', async () => {
    status = 401;
    expect((await post(good)).status).toBe(502);
    expect(box.scheduled).toHaveLength(0);
  });
  it('cancels only after the button, never when the link is opened', async () => {
    const t = await planToken('k', 'me@example.com');
    const u = 'https://gearuptofit.com/shoe-finder/api/plan-stop?t=' + t;
    expect(await (await worker.fetch(new Request(u), env() as never, {} as never)).text()).toContain('Do not send it');
    expect(box.cancelled).toBe(0);
    await worker.fetch(new Request(u, { method: 'POST' }), env() as never, {} as never);
    expect(box.cancelled).toBe(1);
    expect(box.names).toEqual(['plan:' + t]);
    await worker.fetch(new Request(u.slice(0, -3), { method: 'POST' }), env() as never, {} as never);
    expect(box.cancelled).toBe(1);
  });
  it('has text for every kind of answer', () => {
    for (const mode of ['none', 'food', 'plan', 'checklist']) {
      const e = planEmail({ mode, ids: mode === 'plan' ? Object.keys(ITEMS).slice(0, 6) : [] }, 'https://x/');
      expect(e.html + e.text).not.toMatch(/undefined|null|\u2014/);
    }
    expect(checkInEmail().text).toContain('ask them');
  });
});
