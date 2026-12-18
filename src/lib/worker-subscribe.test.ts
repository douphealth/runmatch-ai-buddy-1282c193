import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker, { allowedOrigin, buildContact, handleSubscribe, welcomeTemplateId } from '../../cloudflare/worker.js';
import { subscribe, SUBSCRIBE_URL } from './subscribe';

const URL_ = 'https://gearuptofit.com/shoe-finder/api/subscribe';
const ENV = { BREVO_API_KEY: 'test-key' };
const ENV_WELCOME = { ...ENV, BREVO_WELCOME_TEMPLATE_ID: '23' };
const good = { email: ' Runner@Example.com ', source: 'quiz_gate', consent: true, primaryShoe: 'Brooks Ghost 18', weeklyMileage: 30, injuries: ['shin'], utm: { source: 'google' } };

let calls: { url: string; init: RequestInit }[] = [];
let contactStatus = 201;
let contactBody = '{"id":1}';
let ip = 0;

const req = (body: unknown, opts: { origin?: string | null; method?: string; raw?: string } = {}) => {
  const headers: Record<string, string> = { 'content-type': 'application/json', 'cf-connecting-ip': `10.0.0.${ip++}` };
  if (opts.origin !== null) headers.origin = opts.origin ?? 'https://gearuptofit.com';
  const method = opts.method ?? 'POST';
  return new Request(URL_, { method, headers, body: method === 'POST' ? (opts.raw ?? JSON.stringify(body)) : undefined });
};

beforeEach(() => {
  calls = [];
  contactStatus = 201;
  contactBody = '{"id":1}';
  vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
    calls.push({ url: input, init });
    if (input.endsWith('/v3/contacts')) return new Response(contactStatus === 204 ? null : contactBody, { status: contactStatus });
    return new Response('{"messageId":"m"}', { status: 201 });
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('allowedOrigin', () => {
  it('allows the site and Lovable hosts, nothing else', () => {
    expect(allowedOrigin('https://gearuptofit.com')).toBe('https://gearuptofit.com');
    expect(allowedOrigin('https://www.gearuptofit.com')).toBe('https://www.gearuptofit.com');
    expect(allowedOrigin('https://runmatch-ai-buddy.lovable.app')).toBe('https://runmatch-ai-buddy.lovable.app');
    expect(allowedOrigin('https://evil.com')).toBe('');
    expect(allowedOrigin('https://gearuptofit.com.evil.com')).toBe('');
    expect(allowedOrigin('http://gearuptofit.com')).toBe('');
    expect(allowedOrigin(null)).toBe('');
  });
});

describe('buildContact', () => {
  it('normalises the email and maps the source to its Brevo list', () => {
    const c = buildContact(good, '2026-12-18T00:00:00.000Z');
    expect(c).toMatchObject({ email: 'runner@example.com', listId: 3 });
    expect(c.attributes).toMatchObject({ SOURCE: 'quiz_gate', WEEKLY_MILEAGE: 30, INJURY_HISTORY: 'shin', UTM_SOURCE: 'google' });
    expect(buildContact({ ...good, source: 'exit_popup' }, '').listId).toBe(4);
  });
  it('rejects bad email, missing consent and unknown sources', () => {
    expect(buildContact({ ...good, email: 'nope' }, '').error).toBe('Invalid email');
    expect(buildContact({ ...good, consent: 'yes' }, '').error).toBe('Consent required');
    expect(buildContact({ ...good, source: 'admin' }, '').error).toBe('Invalid source');
    expect(buildContact({ ...good, source: 'toString' }, '').error).toBe('Invalid source');
    expect(buildContact(null, '').error).toBe('Invalid request');
  });
  it('drops values that are out of range or the wrong type', () => {
    const c = buildContact({ ...good, weeklyMileage: -5, shoeCategory: '<script>', injuries: 'all' }, '');
    expect(c.attributes).toMatchObject({ WEEKLY_MILEAGE: null, SHOE_CATEGORY: '', INJURY_HISTORY: '' });
  });
});

describe('POST /shoe-finder/api/subscribe', () => {
  it('adds a new contact to Brevo and sends the configured welcome email once', async () => {
    const res = await worker.fetch(req(good), ENV_WELCOME, undefined);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, welcome: true });
    expect(res.headers.get('access-control-allow-origin')).toBe('https://gearuptofit.com');
    expect(calls.map((c) => c.url)).toEqual(['https://api.brevo.com/v3/contacts', 'https://api.brevo.com/v3/smtp/email']);
    const sent = JSON.parse(String(calls[0].init.body));
    expect(sent).toMatchObject({ email: 'runner@example.com', listIds: [3], updateEnabled: true });
    expect((calls[0].init.headers as Record<string, string>)['api-key']).toBe('test-key');
    expect(JSON.parse(String(calls[1].init.body)).templateId).toBe(23);
  });

  it('sends no welcome email when no template is configured (templates 2-8 are BodyRecomp now)', async () => {
    const res = await handleSubscribe(req(good), ENV, undefined);
    expect(await res.json()).toEqual({ success: true, welcome: false });
    expect(calls.map((c) => c.url)).toEqual(['https://api.brevo.com/v3/contacts']);
    expect(welcomeTemplateId({ BREVO_WELCOME_TEMPLATE_ID: 'abc' })).toBe(0);
    expect(welcomeTemplateId({ BREVO_WELCOME_TEMPLATE_ID: '-1' })).toBe(0);
  });

  it('an existing contact is updated but gets no second welcome email', async () => {
    contactStatus = 204;
    const res = await handleSubscribe(req(good), ENV_WELCOME, undefined);
    expect(await res.json()).toEqual({ success: true, welcome: false });
    expect(calls).toHaveLength(1);
  });

  it('hands the welcome email to waitUntil so the form answers at once', async () => {
    const waitUntil = vi.fn();
    await handleSubscribe(req(good), ENV_WELCOME, { waitUntil });
    expect(waitUntil).toHaveBeenCalledTimes(1);
  });

  it('refuses other sites and requests with no Origin, without calling Brevo', async () => {
    expect((await handleSubscribe(req(good, { origin: 'https://evil.com' }), ENV, undefined)).status).toBe(403);
    expect((await handleSubscribe(req(good, { origin: null }), ENV, undefined)).status).toBe(403);
    expect(calls).toHaveLength(0);
  });

  it('answers 503 when the Brevo key is not set', async () => {
    const res = await handleSubscribe(req(good), {}, undefined);
    expect(res.status).toBe(503);
    expect(calls).toHaveLength(0);
  });

  it('rejects bad input, oversized bodies and GET', async () => {
    expect((await handleSubscribe(req({ ...good, consent: false }), ENV, undefined)).status).toBe(400);
    expect((await handleSubscribe(req(null, { raw: '{oops' }), ENV, undefined)).status).toBe(400);
    expect((await handleSubscribe(req(null, { raw: JSON.stringify({ ...good, firstName: 'x'.repeat(5000) }) }), ENV, undefined)).status).toBe(413);
    expect((await handleSubscribe(req(null, { method: 'GET' }), ENV, undefined)).status).toBe(405);
    expect(calls).toHaveLength(0);
  });

  it('answers a CORS preflight from a Lovable preview', async () => {
    const res = await handleSubscribe(req(null, { method: 'OPTIONS', origin: 'https://runmatch-ai-buddy.lovable.app' }), ENV, undefined);
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe('https://runmatch-ai-buddy.lovable.app');
    expect(res.headers.get('access-control-allow-methods')).toContain('POST');
  });

  it('reports a Brevo failure as 502 and does not send the welcome email', async () => {
    contactStatus = 401;
    contactBody = '{"code":"unauthorized"}';
    const res = await handleSubscribe(req(good), ENV, undefined);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Subscription failed' });
    expect(calls).toHaveLength(1);
  });

  it('slows down one address sending many sign-ups', async () => {
    const same = () => new Request(URL_, { method: 'POST', headers: { origin: 'https://gearuptofit.com', 'cf-connecting-ip': '192.0.2.7' }, body: JSON.stringify(good) });
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) statuses.push((await handleSubscribe(same(), ENV, undefined, 1_000_000)).status);
    expect(statuses.slice(0, 5).every((s) => s === 200)).toBe(true);
    expect(statuses.slice(5)).toEqual([429, 429]);
  });
});

describe('subscribe() in the browser', () => {
  it('posts JSON to the Worker and resolves on success', async () => {
    const f = vi.fn(async () => new Response('{"success":true}', { status: 200 }));
    await subscribe({ email: 'a@b.co', source: 'quiz_gate', consent: true }, f as unknown as typeof fetch);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(SUBSCRIBE_URL);
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toMatchObject({ email: 'a@b.co', consent: true });
  });
  it('throws with the server reason on failure', async () => {
    const f = vi.fn(async () => new Response('{"error":"Email service not configured"}', { status: 503 }));
    await expect(subscribe({ email: 'a@b.co', source: 'quiz_gate', consent: true }, f as unknown as typeof fetch)).rejects.toThrow('Email service not configured');
  });
});
