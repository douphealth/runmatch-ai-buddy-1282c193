import {useState} from 'react';
import {encodeAnswers,type QuizAnswers} from '@/lib/quiz-data';
import {APP_ORIGIN} from '@/lib/site-config';
import type {ScoredShoe,ShoeRotation} from '@/lib/scoring-engine';
import { SUBSCRIBE_URL } from '@/lib/subscribe';
export default function Shortlist({answers,slug,picks,rotation}:{answers:QuizAnswers;slug:string;picks:ScoredShoe[];rotation:ShoeRotation}){
 const [msg,status]=useState(''),[busy,wait]=useState(false),[copy,copied]=useState(false);
 const path='/results/'+slug+'?d='+encodeURIComponent(encodeAnswers(answers));
 const resultsUrl=APP_ORIGIN+path;
 async function send(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const form=e.currentTarget;
  const endpoint=import.meta.env.VITE_EMAIL_WEBHOOK_URL||SUBSCRIBE_URL;
  const payload={email:new FormData(form).get('email'),consent:true,source:'quiz_gate',resultsUrl,
    matchedSlugs:picks.slice(0,3).map(p=>p.shoe.id),rotation:Object.fromEntries(Object.entries(rotation).map(([k,v])=>[k,v?.shoe.id??null])),
    weeklyMileage:answers.weeklyMileage,reminderKm:500,report:{path,picks:picks.slice(0,3).map(({shoe})=>({name:shoe.brand+' '+shoe.model}))}};
  wait(true);status('Sending…');
  try{
   const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
   const data=await res.json().catch(()=>({}));
   if(!res.ok||data.success===false||data.emailed===false)throw Error();
   status(data.reminderScheduled?'Shortlist sent. Your mileage reminder is scheduled.':endpoint===SUBSCRIBE_URL?'Shortlist sent. No reminder scheduled.':'Request received. Check your inbox.');
   form.reset();
  }catch{status('Could not confirm delivery. Try again or copy your results link.')}
  finally{wait(false)}
 }
 return <section className="rounded-3xl border border-border/60 bg-card p-5 md:p-8 space-y-3" aria-label="Email shortlist">
 <h2 className="font-bold text-2xl">Keep your shortlist</h2>
 <form onSubmit={send} className="grid gap-3 md:grid-cols-2"><input className="shortlist-email" aria-label="Email address" placeholder="Email address" autoComplete="email" name="email" type="email" required maxLength={254}/>
 <button disabled={busy} className="bg-primary text-primary-foreground rounded-xl p-3 min-h-12 font-semibold">{busy?'Sending…':answers.weeklyMileage?'Email me my shortlist + ~500 km reminder':'Email me my shortlist'}</button></form>
 <p className="text-xs leading-relaxed text-muted-foreground">By submitting, you agree to email delivery via Brevo. The reminder assumes you do all your weekly distance in one new pair from today. The link holds your answers about terrain, use, feel, fit, brands and budget. It never holds your health answers.</p>
 <p role="status" className="text-sm">{msg}</p>
 <button type="button" className="min-h-11 underline underline-offset-4 font-semibold" onClick={async()=>{try{await navigator.clipboard.writeText(resultsUrl);copied(true)}catch{window.prompt('Copy your link',resultsUrl)}}}>{copy?'Link copied':'Copy my results link'}</button></section>
}
