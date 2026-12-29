// Supplement Match: "Email it to me" and one check-in after eight weeks.
// POST /shoe-finder/api/supplement-plan   { email, consent: true, mode, ids, tips }
// GET|POST /shoe-finder/api/plan-stop?t=  cancels the check-in
//
// It lives here because this Worker already holds the Brevo key. The page never sends quiz answers: only which
// kind of answer it showed and the ids of the supplements on the list. Both are checked against the lists below,
// so the form cannot be used to send someone else's text or links. Nothing about supplements is saved in Brevo's
// contact list, and people with a health condition, medicines or a pregnancy get a list of questions, with no names.

const APP = "https://gearuptofit.com/supplement-match/";
const PRIVACY = "https://gearuptofit.com/privacy-policy/";
const STOP = "https://gearuptofit.com/shoe-finder/api/plan-stop?t=";
export const CHECK_IN_MS = 56 * 86400000;
const TIPS_LIST = 5;

const topic = (slug) => APP + slug + "/";
/** id -> [name, what to check on the label, page with more] */
export const ITEMS = {
  vitamin_d: ["Vitamin D", "Count the vitamin D in everything you take, also in a multivitamin.", topic("vitamin-d")],
  b12: ["Vitamin B12", "Look for added B6 or folate. You may already get them elsewhere.", topic("vitamin-b12")],
  omega3: ["Omega-3", "Read the EPA and DHA amounts, not the total fish oil.", topic("omega-3")],
  magnesium: ["Magnesium", "Read the amount of magnesium itself (\"elemental\"), not the weight of the compound.", topic("magnesium")],
  iron: ["Iron", "Ask for a blood test before you buy iron. Too much can harm you.", topic("iron")],
  creatine: ["Creatine", "Plain creatine monohydrate is enough. Check for added ingredients.", topic("creatine")],
  zinc: ["Zinc", "Add up the zinc from all your products and check it against the daily limit.", topic("zinc")],
  vitamin_c: ["Vitamin C", "A small amount is enough. More is not better.", topic("vitamin-c")],
  calcium: ["Calcium", "Read the amount of calcium itself, and count any added vitamin D.", topic("calcium")],
  probiotics: ["Probiotics", "Look for the full strain name and the amount at the end of shelf life.", topic("probiotics")],
  melatonin: ["Melatonin", "Look for a low dose. Many products hold far more than you need.", topic("melatonin")],
  multivitamin: ["Multivitamin", "Check that no vitamin or mineral goes over its daily limit.", topic("multivitamin")],
  protein: ["Protein", "Compare protein per serving, allergens and added sugar.", APP],
  fiber: ["Fiber", "Check the type and the grams per serving. Start low and drink water.", APP],
  electrolytes: ["Electrolytes", "Compare the sodium per bottle and check for caffeine.", APP],
};
ITEMS.probiotic = ITEMS.probiotics;
ITEMS.prenatal = ["Prenatal", "Choose it together with your prenatal care team.", APP];
/** For people whose gaps food can close. */
const FOOD = {
  vitamin_d: "Oily fish, eggs and fortified drinks. Read the label.",
  b12: "Fish, meat, eggs, milk, or a fortified drink or cereal.",
  omega3: "Oily fish. Without fish, ask about oil from algae.",
  magnesium: "Nuts, seeds, beans, greens and whole grains.",
  zinc: "Meat, beans, seeds and whole grains.",
  calcium: "Milk, yogurt, fortified drinks or calcium-set tofu.",
  protein: "One more protein food a day: eggs, yogurt, fish, tofu or beans.",
  fiber: "Beans, oats, fruit and vegetables. Add them slowly.",
};
const MODES = {
  none: ["You probably do not need a supplement.", "Your food comes close to the daily amounts we checked. Keep eating the way you do."],
  food: ["Start with food.", "Food can likely close the gaps we found, so a product comes second. Pick the foods that are safe for you and that you like."],
  plan: ["Your list", "One product at a time, a week apart. That way you can tell what helps."],
  checklist: ["Ask before you buy", "Your answers say a pharmacist or your care team should look at this first. Take these questions with you."],
};
const QUESTIONS = [
  ["Can I take this with my medicines or condition?", "Bring the boxes, or photos of the labels."],
  ["Do I need a test first?", "A test can show whether you are low in something."],
  ["How much, and for how long?", "Ask when to stop and what to watch for."],
];
const CHECKS = [
  ["Look for an independent test mark", "USP, NSF or Informed Sport on the label."],
  ["Add up the amounts", "The same vitamin is often in two products."],
  ["Taking medicine?", "Ask a pharmacist first. It takes a few minutes."],
];

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const link = (u, t, c = "#276453") => `<a href="${esc(u)}" style="color:${c};font-weight:bold;text-decoration:underline">${esc(t)}</a>`;
const button = (u, t) => `<a href="${esc(u)}" style="display:block;text-align:center;border:14px solid #123b34;border-radius:28px;background:#123b34;color:#fff;text-decoration:none;font:bold 16px/21px Arial,Helvetica,sans-serif">${esc(t)}</a>`;
const row = (title, text, more = "") => `<div style="padding:15px 0;border-top:1px solid #d7ded2"><strong style="font-size:17px">${esc(title)}</strong><div style="margin-top:4px;color:#415951">${esc(text)}${more}</div></div>`;

function layout({ preview, title, intro, body, foot }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f5f6f1;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${esc(preview)}</div>
<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px 8px">
<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:18px">
<tr><td style="background:#123b34;border-radius:18px 18px 0 0;padding:26px 26px 28px">
<div style="font:bold 12px Arial;letter-spacing:1.4px;color:#d8ed8c">GEARUPTOFIT / SUPPLEMENT MATCH</div>
<h1 style="font:normal 32px/1.15 Georgia,'Times New Roman',serif;color:#fff;margin:14px 0 10px">${esc(title)}</h1>
<p style="font:16px/1.5 Arial;color:#dfe8dc;margin:0">${esc(intro)}</p></td></tr>
<tr><td style="padding:12px 26px 26px;font:16px/1.5 Arial,Helvetica,sans-serif;color:#113f34">${body}</td></tr>
<tr><td style="border-top:1px solid #d7ded2;padding:18px 26px;font:13px/19px Arial;color:#56695f">${foot}</td></tr>
</table></td></tr></table></body></html>`;
}

/** Checks the body. Returns { error } or what the email needs. */
export function readPlan(body) {
  if (!body || typeof body !== "object") return { error: "Invalid request" };
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return { error: "Invalid email" };
  if (body.consent !== true) return { error: "Consent required" };
  if (typeof body.mode !== "string" || !Object.prototype.hasOwnProperty.call(MODES, body.mode)) return { error: "Invalid request" };
  const named = body.mode === "plan" || body.mode === "food";
  const ids = named && Array.isArray(body.ids) ? [...new Set(body.ids)].filter((id) => typeof id === "string" && Object.prototype.hasOwnProperty.call(ITEMS, id)).slice(0, 8) : [];
  return { email, mode: body.mode, ids, tips: body.tips === true };
}

export function planEmail({ mode, ids, tips }, stopUrl) {
  const [title, intro] = MODES[mode];
  const list = ids.map((id) => (mode === "food" && FOOD[id] ? [ITEMS[id][0], FOOD[id], ITEMS[id][2]] : ITEMS[id]));
  const items = list.map(([n, t, u]) => row(n, t, u === APP ? "" : " " + link(u, "Read more"))).join("");
  const lines = (mode === "checklist" ? QUESTIONS : CHECKS).map(([h, t]) => row(h, t)).join("");
  const second = mode === "checklist" ? "Questions to ask" : "Before you buy anything";
  const amounts = mode === "checklist"
    ? "Your PDF has room for the answers."
    : "The amounts and limits for you are in your PDF.";
  const again = "Did not save it? We do not keep your answers, so fill in your plate again. It takes a few minutes.";
  const checkIn = stopUrl ? `You asked for this email on Supplement Match. We will check in once, in eight weeks${tips ? "" : ", and then stop"}.` : "You asked for this email on Supplement Match.";
  const note = "For information only. It does not replace advice from a doctor, dietitian or pharmacist.";
  const html = layout({
    preview: "Your list, what to check on the label and where to find the amounts.",
    title, intro,
    body: `${items}<h2 style="font:normal 23px/1.2 Georgia,serif;margin:22px 0 12px">${second}</h2>${lines}
<p style="margin:14px 0 16px;border-top:1px solid #d7ded2;padding-top:16px">${esc(amounts)} ${esc(again)}</p>${button(APP, "Open Supplement Match")}`,
    foot: `${esc(checkIn)}${stopUrl ? " " + link(stopUrl, "Do not send the second one") + "." : ""}<br>${esc(note)}<br>${link(PRIVACY, "Privacy")}`,
  });
  const text = [title, intro, ...list.map(([n, t, u]) => `${n}: ${t}${u === APP ? "" : " " + u}`), second + ":",
    ...(mode === "checklist" ? QUESTIONS : CHECKS).map(([h, t]) => `- ${h} ${t}`), amounts, again, APP, checkIn, stopUrl && `Do not send the second one: ${stopUrl}`, note].filter(Boolean).join("\n\n");
  return { subject: "Your Supplement Match list", html, text };
}

export function checkInEmail() {
  const steps = [
    ["If you take something: do you still need it?", "If a doctor told you to take it, keep going and ask them. If not, and you notice no difference, stopping is a fair choice."],
    ["Add up the labels again", "New product in the house? The same vitamin may now be in two of them."],
    ["Has your food changed?", "Fill in your plate again. It shows what your food covers now."],
  ];
  const title = "Eight weeks on: still worth it?", intro = "Three quick checks. You may be able to buy less.";
  const foot = "You asked for this one check-in on Supplement Match. There are no more emails after this one.";
  const note = "For information only. It does not replace advice from a doctor, dietitian or pharmacist.";
  return {
    subject: "Eight weeks on: still worth it?",
    html: layout({ preview: intro, title, intro, body: steps.map(([h, t]) => row(h, t)).join("") + `<div style="height:14px"></div>` + button(APP, "Check my plate"), foot: `${foot}<br>${note}<br>${link(PRIVACY, "Privacy")}` }),
    text: [title, intro, ...steps.map(([h, t]) => `- ${h} ${t}`), APP, foot, note].join("\n\n"),
  };
}

/** One secret, stable token per address, so the cancel link cannot be guessed from the address. */
export async function planToken(secret, email) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("supplement-plan:" + email));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const reminder = (env, token) => env.REMINDERS && env.REMINDERS.get(env.REMINDERS.idFromName("plan:" + token));

/** Called after the shared checks (origin, rate limit, size, JSON). */
export async function sendPlan(body, env, sendEmail) {
  const p = readPlan(body);
  if (p.error) return { status: 400, body: { error: p.error } };
  const apiKey = env.BREVO_API_KEY;
  let stop = "";
  try {
    const token = await planToken(apiKey, p.email);
    const box = reminder(env, token);
    if (box) {
      // At most three a day to one address, whoever fills in the form.
      if (!(await box.allowPlan())) return { status: 429, body: { error: "Too many emails to this address today." } };
      stop = STOP + token;
    }
    const sent = await sendEmail(apiKey, { email: p.email, source: "supplement_match", sender: "GearUpToFit · Supplement Match" }, planEmail(p, stop), "supplement-plan");
    if (!sent) return { status: 502, body: { error: "Email not sent" } };
    if (box) await box.schedulePlan(p.email);
  } catch (e) {
    console.error("Supplement plan failed", String((e && e.message) || e).slice(0, 200));
    return { status: 502, body: { error: "Email not sent" } };
  }
  if (p.tips) {
    try {
      const r = await fetch("https://api.brevo.com/v3/contacts", {
        method: "POST",
        headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ email: p.email, attributes: { SOURCE: "supplement_match", OPT_IN_DATE: new Date().toISOString() }, listIds: [TIPS_LIST], updateEnabled: true }),
      });
      if (!r.ok) console.error("Supplement tips sign-up failed", r.status);
    } catch {
      console.error("Supplement tips sign-up failed");
    }
  }
  return { status: 200, body: { success: true, checkIn: Boolean(stop) } };
}

const page = (title, body) => new Response(
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title>
<body style="margin:0;background:#f5f6f1;color:#113f34;font:18px/1.5 Arial,Helvetica,sans-serif"><main style="max-width:460px;margin:12vh auto;padding:0 20px"><h1 style="font:normal 34px/1.15 Georgia,serif">${title}</h1>${body}</main></body></html>`,
  { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow", "referrer-policy": "no-referrer" } });

/** A click in the email only opens this page: mail scanners follow links, so the button does the cancelling. */
export async function planStop(request, env) {
  const token = new URL(request.url).searchParams.get("t") || "";
  if (!/^[0-9a-f]{64}$/.test(token)) return page("This link does not work", "<p>Open the link from your email again.</p>");
  if (request.method !== "POST")
    return page("Skip the second email?", `<form method="post"><button style="font:bold 17px Arial;background:#123b34;color:#fff;border:0;border-radius:28px;padding:15px 26px">Do not send it</button></form>`);
  const box = reminder(env, token);
  if (box) await box.cancelPlan();
  return page("Done", "<p>We will not send the second email.</p>");
}
