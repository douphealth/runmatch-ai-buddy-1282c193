import { listingPhoto } from './wear/images.js';
import inventory from "./wear/catalog.json" with { type: "json" };
export const findPair = name => inventory.find(row => (row.brand+" "+row.model).toLowerCase() === name.toLowerCase());
export const PUBLIC_BASE = "https://gearuptofit.com/shoe-finder";
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

const table = '<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">';
const label = 'font-size:11px;font-weight:bold;letter-spacing:1.6px;color:#00665d;text-transform:uppercase';
const small = 'font-size:14px;line-height:21px;color:#46596b';
const wearUrl = PUBLIC_BASE + '/wear/';
const link = (url, title) => `<a href="${esc(url)}" style="color:#00665d;font-weight:bold;text-decoration:underline">${esc(title)}</a>`;
const button = (url, title) => `<a href="${esc(url)}" style="display:block;text-align:center;border:14px solid #00665d;border-radius:10px;background:#00665d;color:#fff;text-decoration:none;font-size:16px;line-height:21px;font-weight:bold">${esc(title)} &rarr;</a>`;
const heading = title => `<h1 style="font-size:32px;line-height:1.12;letter-spacing:-1px;margin:9px 0 0">${esc(title)}</h1>`;
const panel = content => `<div style="background:#e8f7f3;border-radius:12px;padding:20px;margin-top:18px;color:#113e39">${content}</div>`;

function layout(preview, body, reason) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <style>@media only screen and (max-width:480px){.pad{padding:20px!important}.outer{padding:0!important}h1{font-size:27px!important}.alt{padding-left:12px!important}}</style></head>
  <body style="margin:0;background:#edf2f4;font-family:Arial,Helvetica,sans-serif">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${esc(preview)}</div>
  ${table}<tr><td class="outer" align="center" style="padding:24px 8px">
  <!--[if mso]><table role="presentation" width="600"><tr><td><![endif]-->
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:white;border-radius:16px">
  <tr><td style="background:#102439;color:#fff;border-radius:15px 15px 0 0;padding:17px 24px">
  ${table}<tr><td style="font:bold italic 22px Arial;color:#fff;letter-spacing:-1px">Shoe<span style="color:#84f7d0"> Finder</span></td>
  <td align="right" style="font:bold 11px Arial;color:#fff;letter-spacing:1.5px">GEARUPTOFIT</td></tr></table></td></tr>
  <tr><td class="pad" style="padding:30px 34px;font:16px/1.5 Arial,Helvetica,sans-serif;color:#102439">${body}</td></tr>
  <tr><td align="center" style="border-top:1px solid #dae5e7;padding:18px;font:12px/18px Arial;color:#526373">${esc(reason)}<br>${link(PUBLIC_BASE+'/', 'GearUpToFit · Shoe Finder')}</td></tr>
  </table><!--[if mso]></td></tr></table></body></html>`;
}

function contrast(shoe, first) {
  if (!shoe || !first) return '';
  if (shoe.drop_mm === 0 && first.drop_mm > 0) return 'Try this if you prefer a level heel and forefoot. Start with a short run.';
  if (shoe.wide_available && !first.wide_available) return 'Try the wide version if the top pick pinches across your forefoot.';
  if (shoe.stack_heel_mm != null && first.stack_heel_mm != null) {
    const diff = Math.round((shoe.stack_heel_mm - first.stack_heel_mm)*10)/10;
    if (Math.abs(diff) >= 3) return `The heel sits ${Math.abs(diff)} mm ${diff > 0 ? 'higher' : 'lower'} than the top pick. ${diff < 0 ? 'Try it for a closer feel to the ground.' : 'Try it for more material under your heel.'}`;
  }
  if (shoe.weight_g && first.weight_g && shoe.weight_g !== first.weight_g)
    return `Listed at ${Math.abs(shoe.weight_g - first.weight_g)} g ${shoe.weight_g < first.weight_g ? 'lighter' : 'heavier'} than the top pick. Compare both in your size.`;
  return 'Compare heel hold and toe room in your usual running socks.';
}

const disclosure = 'As an Amazon Associate, GearUpToFit earns a commission on qualifying purchases at no extra cost to you.';
const fit = 'Wear your running socks. Leave a thumb’s width ahead of your longest toe and check that your heel stays put on stairs.';
export function reportEmail(c) {
  const { picks, resultUrl, pdfUrl } = c.report;
  const first = picks.length && findPair(picks[0].name);
  const top = picks[0]?.name || c.primaryShoe;
  const subject = top ? `Your shoe report: start with the ${top}` : 'Your running shoe report';
  const weekly = Number(c.attributes?.WEEKLY_MILEAGE);
  const plan = weekly > 0 ? `At ${weekly} km per week, you’ll cover about ${Math.round(4*weekly)} km in four weeks. If you rotate shoes, count only the runs in this pair.` :
    'Log the distance for each pair separately. After four weeks, compare the soles with a photo from day one.';
  const reason = 'You requested this shoe report from the GearUpToFit Shoe Finder.';
  const affiliate = picks.some(p => p.url);
  const lines = [];
  const cards = picks.map(({name,url}, i) => {
    const s = findPair(name);
    // Shortlists deliberately omit retailer links. Only the catalog controls image selection.
    const photo = listingPhoto(s);
    const width = i ? 160 : 290;
    const image = photo ? `<a href="${esc(url || resultUrl)}"><img src="${esc(photo)}" alt="${esc(name)}" width="${width}" style="display:block;margin:auto;border:0;width:100%;max-width:${width}px;height:auto"></a>` : '';
    const specs = s ? [s.drop_mm != null && s.drop_mm+' mm drop', s.weight_g && s.weight_g+' g',
      s.cushioning_1_10 && s.cushioning_1_10+'/10 cushioning', s.wide_available && 'Wide available'].filter(Boolean).join(' · ') : '';
    const tip = i ? contrast(s, first) : s?.terrain?.includes('trail') && !s.terrain.includes('road')
      ? 'Test the fit on a slope. Your toes should stay clear of the front on descents and your heel should stay secure uphill.'
      : fit;
    const shop = url ? `<div style="margin-top:8px;font-size:14px">${link(url,'Check sizes on Amazon →')}</div>` : '';
    lines.push([`${i+1}. ${name}`, specs, tip, url].filter(Boolean).join('\n'));
    if (!i) return `<div style="text-align:center"><div style="${label}">${c.firstName ? esc(c.firstName)+' · ' : ''}01 / Try this one first</div>
      ${heading(name)}${image}
      ${specs ? `<div style="background:#e8f7f3;border-radius:8px;color:#094b44;padding:11px 6px;font-size:14px;font-weight:bold">${esc(specs)}</div>` : ''}
      ${shop}</div><p style="margin:18px 0">${esc(tip)}</p>
      ${button(resultUrl, picks.length > 1 ? 'Compare my picks' : 'View my result')}`;
    return `<tr>${image ? `<td width="32%" style="border-top:1px solid #dae5e7;padding:14px 0">${image}</td>` : ''}
      <td ${image ? 'class="alt"' : 'colspan="2"'} style="border-top:1px solid #dae5e7;padding:20px 0 20px ${image ? 20 : 0}px;font:16px/1.35 Arial;color:#102439">
      <span style="${label}">0${i+1}</span> &nbsp;<strong style="font-size:18px">${esc(name)}</strong>
      <div style="${small};margin:4px 0">${esc(specs)}</div>${esc(tip)}${shop}</td></tr>`;
  });
  const html = layout('Your fit test, shoe comparison and printable running log.',
    (affiliate ? `<div style="${small};margin-bottom:18px">${disclosure}</div>` : '') +
    (cards[0] || heading('Your running shoe guide') + `<p>${fit}</p>${button(resultUrl,'Open my results')}`) +
    (cards.length > 1 ? `<h2 style="font-size:21px;margin:26px 0 12px">How the others compare</h2>${table}${cards.slice(1).join('')}</table>` : '') +
    panel(`<div style="${label}">Your first four weeks</div><p style="margin:8px 0">${esc(plan)}</p>${link(wearUrl,'Estimate shoe wear →')}`) +
    `<p style="margin:22px 0 10px">Save the comparison, fit checklist and printable run log for your next fitting.</p>${button(pdfUrl,'Download my PDF guide')}`, reason);
  const text = [c.firstName ? `Hi ${c.firstName},` : '', affiliate && disclosure, ...lines, !lines.length && fit,
    `Your full results: ${resultUrl}`, plan, wearUrl, `Download your PDF report: ${pdfUrl}`, reason].filter(Boolean).join('\n\n');
  return {subject,html,text};
}

function checklist({subject, title, intro, steps, action, url, reason, extra = ''}) {
  const html = layout(intro, `<div style="${label}">Shoe Finder / Field guide</div>${heading(title)}<p>${esc(intro)}</p>` +
    steps.map(([h,b],i) => `<div style="padding:17px 0;border-top:1px solid #dae5e7"><span style="${label}">0${i+1}</span> &nbsp;<strong>${esc(h)}</strong><div style="margin-top:5px">${esc(b)}</div></div>`).join('') +
    button(url, action) + (extra ? panel(esc(extra)+' '+link(wearUrl,'Check shoe wear →')) : ''), reason);
  const text = [intro,...steps.map(([h,b],i)=>`${i+1}. ${h}\n${b}`),action,url,extra,extra && wearUrl,reason].filter(Boolean).join('\n\n');
  return {subject,html,text};
}

export function guideEmail(c) {
  return checklist({
    subject:'Your free running-shoe guide from GearUpToFit',
    title:'Find your fit in three steps',
    intro:`Hi${c.firstName ? ' '+c.firstName : ''}, take your usual running socks and your current shoes to the store. Here’s what to check.`,
    steps:[
      ['Choose your main run','Think back to your last five runs. If most were on pavement, start with a road trainer. For loose trails, look for a tread that grips on climbs and descents.'],
      ['Check both feet',fit],
      ['Compare two pairs','Walk briskly in each pair indoors. If the length is right but the sides squeeze, try a wider fit before going up a size.']
    ],
    action:'Find shoes for my runs',url:PUBLIC_BASE+'/',
    extra:'Unsure whether your current pair needs replacing?',
    reason:'You requested this running shoe guide from GearUpToFit.'
  });
}

export function reminderEmail() {
  return checklist({
    subject:'Your 500 km check-in: how are your shoes holding up?',
    title:'How’s the tread holding up?',
    intro:'Your weekly estimate puts a new pair near 500 km if you wore it for every run. Use the actual distance in your log if you have it.',
    steps:[
      ['Compare the soles','Look at both heels and forefeet. Check for smooth patches where you rely on grip and rubber worn through to foam.'],
      ['Check for a lean','Stand both shoes on a flat surface. Look from behind for a new tilt or a collapsed heel.'],
      ['Decide on your next run','If grip and fit still feel consistent, keep logging runs and check again in a month. If the sole is separating or grip is failing, set the pair aside.']
    ],
    action:'Check my pair',url:wearUrl,reason:'You requested this one-time mileage reminder from the GearUpToFit Shoe Finder.'
  });
}

