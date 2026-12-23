import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker, { allowedOrigin, buildContact, buildReport, guideEmail, handleSubscribe, reportEmail, stripHealth } from '../../cloudflare/worker.js';
import { subscribe, SUBSCRIBE_URL } from './subscribe';
import catalog from '../../cloudflare/wear/catalog.json';
import { listingPhoto } from '../../cloudflare/wear/images.js';

const URL_ = 'https://gearuptofit.com/shoe-finder/api/subscribe';
const ENV = { BREVO_API_KEY: 'test-key' };
const good = { email: ' Runner@Example.com ', source: 'quiz_gate', consent: true, primaryShoe: 'Brooks Ghost 18', weeklyMileage: 30, injuries: ['shin'], utm: { source: 'google' } };
const report = {
  path: '/results/neutral-10k-road-neutral?d=eyJmb290VHlwZSI6Im5ldXRyYWwifQ%3D%3D',
  picks: [
    { name: 'Brooks Ghost 18', url: 'https://www.amazon.com/dp/B0FP79W5FR?tag=papalex-gutf-20' },
    { name: 'Asics Gel-Nimbus 28', url: 'https://www.amazon.com/dp/B0FTP5CNR5?tag=someone-else-20' },
    { name: 'Hoka Clifton 10' },
  ],
};
const sentEmail = () => JSON.parse(String(calls.find((c) => c.url.endsWith('/v3/smtp/email'))!.init.body));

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
  it('allows the site and Pages hosts, nothing else', () => {
    expect(allowedOrigin('https://gearuptofit.com')).toBe('https://gearuptofit.com');
    expect(allowedOrigin('https://www.gearuptofit.com')).toBe('https://www.gearuptofit.com');
    expect(allowedOrigin('https://runmatch.gearup-flow-master.pages.dev')).toBe('https://runmatch.gearup-flow-master.pages.dev');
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
    expect(c.attributes).toMatchObject({ SOURCE: 'quiz_gate', WEEKLY_MILEAGE: 30, UTM_SOURCE: 'google' });
    // an old page may still send injuries: they are not stored
    expect(JSON.stringify(c)).not.toMatch(/INJURY|shin/);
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
    expect(c.attributes).toMatchObject({ WEEKLY_MILEAGE: null, SHOE_CATEGORY: '' });
  });
});

describe('report email: only checked pieces reach it', () => {
  it('rebuilds Amazon links from the ASIN with our tag and drops anything else', () => {
    const r = buildReport({ ...report, picks: [...report.picks, { name: 'Fourth Shoe' }] })!;
    expect(r.picks).toEqual([
      { name: 'Brooks Ghost 18', url: 'https://www.amazon.com/dp/B0FP79W5FR?tag=papalex-gutf-20' },
      { name: 'Asics Gel-Nimbus 28', url: 'https://www.amazon.com/dp/B0FTP5CNR5?tag=papalex-gutf-20' },
      { name: 'Hoka Clifton 10', url: '' },
    ]);
    const evil = buildReport({ path: report.path, picks: [{ name: 'Nice Shoe', url: 'https://evil.com/dp/B0FP79W5FR' }, { name: 'Win a prize at evil.com', url: '' }, { name: '<b>x</b>' }] })!;
    expect(evil.picks).toEqual([{ name: 'Nice Shoe', url: '' }]);
  });
  it('accepts only our own result pages as the link', () => {
    expect(buildReport({ path: 'https://evil.com/results/x', picks: [] })).toBeNull();
    expect(buildReport({ path: '/results/x?d=a&next=https://evil.com', picks: [] })).toBeNull();
    expect(buildReport({ path: '/admin', picks: [] })).toBeNull();
    expect(buildReport({ path: '/results/trail-ultra-stability', picks: [] })!.pdfUrl).toBe('https://gearuptofit.com/shoe-finder/results/trail-ultra-stability?pdf=1');
    expect(buildReport(undefined)).toBeNull();
  });
  it('escapes and filters names, so typed text cannot become a link or markup', () => {
    const c = buildContact({ ...good, firstName: '<a href=x>Bob</a>', primaryShoe: 'visit evil.com now', report: { path: report.path, picks: [] } }, '');
    expect(c.firstName).toBe('');
    expect(c.primaryShoe).toBe('');
    const mail = reportEmail(c);
    expect(mail.subject).toBe('Your running shoe report');
    expect(mail.html).not.toContain('evil');
    expect(mail.html).not.toContain('<a href=x>');
    expect(guideEmail({ ...c, firstName: 'Zoë' }).text.startsWith('Hi Zoë,')).toBe(true);
  });
});

describe('old links that still hold health answers', () => {
  it('are cleaned before they go into an email', () => {
    const d = btoa(JSON.stringify({ footType: 'wide', injuries: ['knee-pain'] }));
    const out = stripHealth('/results/x?d=' + encodeURIComponent(d));
    const back = JSON.parse(atob(decodeURIComponent(out.split('d=')[1])));
    expect(back).toEqual({ footType: 'wide' });
    const r = buildReport({ path: '/results/neutral-10k-road-neutral?d=' + encodeURIComponent(d), picks: [] })!;
    expect(r.pdfUrl).not.toContain(encodeURIComponent(d));
    expect(stripHealth('/results/x?d=broken')).not.toContain('injuries');
  });
});

describe('POST /shoe-finder/api/subscribe', () => {
  it('adds the contact to Brevo and emails the report when the sign-up comes from a results page', async () => {
    const res = await worker.fetch(req({ ...good, firstName: 'Alex', report }), ENV, undefined);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, emailed: true });
    expect(res.headers.get('access-control-allow-origin')).toBe('https://gearuptofit.com');
    expect(calls.map((c) => c.url)).toEqual(['https://api.brevo.com/v3/contacts', 'https://api.brevo.com/v3/smtp/email']);
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({ email: 'runner@example.com', listIds: [3], updateEnabled: true });
    expect((calls[0].init.headers as Record<string, string>)['api-key']).toBe('test-key');
    const mail = sentEmail();
    expect(mail.to).toEqual([{ email: 'runner@example.com', name: 'Alex' }]);
    expect(mail.sender).toEqual({ name: 'GearUpToFit · Shoe Finder', email: 'info@gearuptofit.com' });
    expect(mail.subject).toBe('Your shoe report: start with the Brooks Ghost 18');
    expect(mail.templateId).toBeUndefined();
    expect(mail.htmlContent).toContain('https://gearuptofit.com/shoe-finder/results/neutral-10k-road-neutral?d=eyJmb290VHlwZSI6Im5ldXRyYWwifQ%3D%3D&amp;pdf=1');
    expect(mail.textContent).toContain('Download your PDF report: https://gearuptofit.com/shoe-finder/results/neutral-10k-road-neutral?d=eyJmb290VHlwZSI6Im5ldXRyYWwifQ%3D%3D&pdf=1');
    expect(mail.htmlContent).toContain('commission');
  });

  it('emails the report to a contact that already exists too (they asked for it again)', async () => {
    contactStatus = 204;
    const res = await handleSubscribe(req({ ...good, report }), ENV, undefined);
    expect(await res.json()).toEqual({ success: true, emailed: true });
    expect(calls).toHaveLength(2);
  });

  it('sends the running-shoe guide when the sign-up is not from a results page', async () => {
    const res = await handleSubscribe(req({ ...good, source: 'exit_popup', primaryShoe: undefined }), ENV, undefined);
    expect(await res.json()).toEqual({ success: true, emailed: true });
    const mail = sentEmail();
    expect(mail.subject).toBe('Your free running-shoe guide from GearUpToFit');
    expect(mail.htmlContent).toContain('https://gearuptofit.com/shoe-finder/');
    expect(mail.tags).toContain('runmatch-guide');
  });

  it('still saves the contact and answers 200 when the email itself fails', async () => {
    vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
      calls.push({ url: input, init });
      return input.endsWith('/v3/contacts') ? new Response('{"id":1}', { status: 201 }) : new Response('{"code":"bad"}', { status: 400 });
    });
    const res = await handleSubscribe(req({ ...good, report }), ENV, undefined);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, emailed: false });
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
    expect((await handleSubscribe(req(null, { raw: JSON.stringify({ ...good, firstName: 'x'.repeat(9000) }) }), ENV, undefined)).status).toBe(413);
    expect((await handleSubscribe(req(null, { method: 'GET' }), ENV, undefined)).status).toBe(405);
    expect(calls).toHaveLength(0);
  });

  it('answers a CORS preflight from a Pages preview', async () => {
    const res = await handleSubscribe(req(null, { method: 'OPTIONS', origin: 'https://runmatch.gearup-flow-master.pages.dev' }), ENV, undefined);
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe('https://runmatch.gearup-flow-master.pages.dev');
    expect(res.headers.get('access-control-allow-methods')).toContain('POST');
  });

  it('reports a Brevo failure as 502 and sends no email', async () => {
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
    expect(await subscribe({ email: 'a@b.co', source: 'quiz_gate', consent: true }, f as unknown as typeof fetch)).toEqual({ emailed: false });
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

it('sends a first-party shortlist and schedules the requested mileage reminder',async()=>{
  const schedule=vi.fn();
  const response=await worker.fetch(req({...good,report,reminderKm:500}),{...ENV,REMINDERS:{idFromName:()=>1,get:()=>({schedule})}},undefined);
  expect((await response.json()).reminderScheduled).toBe(true);
  expect(schedule).toHaveBeenCalledWith('runner@example.com',30);
  expect(sentEmail().htmlContent).not.toContain('amazon.com/dp/');
});

it('renders all three name-only trail picks in the outgoing Brevo message', async () => {
  const picks = ['Asics Metafuji Trail 2', 'Altra Superior 7', 'Brooks Catamount 4']
    .map(name => ({name, image: 'https://evil.example/photo'}));
  await worker.fetch(req({...good, report: {...report, picks}, reminderKm:500}), ENV, undefined);
  const {htmlContent, textContent} = sentEmail();
  expect(htmlContent.match(/<img /g)).toHaveLength(3);
  for (const id of ['41-V7mPq4bL','31XcDqjLxNL','41Wb3ZuPinL'])
    expect(htmlContent).toContain('https://m.media-amazon.com/images/I/'+id+'._SL500_.jpg');
  expect(htmlContent).not.toContain('evil.example');
  expect(htmlContent).not.toContain('amazon.com/dp/');
  expect(textContent).toContain('0 mm drop');
  expect(textContent).toContain('7.5 mm lower');
  expect(textContent).toContain('120 km');
});

it('uses the catalog photo for each model without a retailer URL', () => {
  for (const shoe of catalog) {
    const name = shoe.brand+' '+shoe.model;
    const c = buildContact({...good, report:{...report,picks:[{name}]}}, '');
    const photo = listingPhoto(shoe);
    expect(photo, name).toBeTruthy();
    expect(reportEmail(c).html, name).toContain('src="'+photo+'"');
  }
});
