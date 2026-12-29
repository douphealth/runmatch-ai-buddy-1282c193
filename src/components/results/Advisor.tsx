import { useState } from 'react';
import { catalogRecord, fresh, releases, startingSize, variantFor, type FitProfile, type Variant } from '@/lib/catalog';
import type { Shoe } from '@/lib/shoe-database';
import { shoeDatabase } from '@/lib/shoe-database';
import type { TieQuestion } from '@/lib/tie-question';
import { getNewerVersion } from '@/lib/shoe-insights';

export function EvidenceNote({shoe,fit={}}:{shoe:Shoe;fit?:FitProfile}) {
  const base=catalogRecord(shoe);
  const variants=releases.filter(r=>r.id===shoe.id);
  const newer=getNewerVersion(shoe);
  const successors=releases.filter(r=>r.fields.predecessor?.value===shoe.id && (!r.market || !fit.market || r.market===fit.market));
  const sources=[base,...variants].filter(r=>Object.values(r.fields).some(f=>f.url));
  return <div className="space-y-1 text-xs leading-relaxed text-muted-foreground">
    <p>{fit.market && fit.market!=='other'?fit.market:'Local market'} · Stock and live price unknown. US launch MSRP only.</p>
    {fit.sex && !variantFor(shoe.id,fit) && <p>Exact {fit.sex}’s regional variant unverified. Any listed source below is for its stated market only.</p>}
    {newer && <p><strong>{successors.some(r=>r.id===newer.id)?'Successor announced.':'Possible later model.'}</strong> Check the local release of {newer.model}. If both fit, compare current prices.</p>}
    {successors.map(r=><Release key={[r.id,r.market,r.sex,r.sku].join('|')} row={r} fit={fit}/>)}
    {sources.length ? <details>
      <summary className="cursor-pointer py-2 font-semibold text-foreground">Partial manufacturer data · {sources.map(r=>Object.values(r.fields).find(v=>v.url)?.checked).sort().at(-1)}</summary>
      {sources.map(r=><Release row={r} key={[r.id,r.market,r.sex,r.sku].join('|')} fit={fit}/>)}
      <p>Unlisted fields and sample sizes are unverified. Other figures are catalog references. Cushioning is editorial.</p>
    </details>:<p>Manufacturer verification unknown. Catalog figures are indicative. {shoe.sourceURL && <a className="underline" href={shoe.sourceURL} rel="noreferrer" target="_blank">Check with {shoe.brand}</a>}</p>}
  </div>;
}

function Release({row,fit}:{row:Variant;fit:FitProfile}){
  const first=Object.values(row.fields).find(v=>v.url)!;
  const f=row.fields;
  const start=startingSize(row,fit);
  return <p className="my-2">
    <a href={first.url!} className="underline" target="_blank" rel="noreferrer">{row.brand} {row.family} {row.version} · {row.market??(f.lifecycle?.value==='announced'?'announcement':'market unverified')} {row.sex} {row.sku}</a>
    {' · '}{first.checked}{f.lifecycle && ' · '+f.lifecycle.value}{first.stale||!fresh(first.checked)?' · stale':''}
    {f.dropMM && ' · '+f.dropMM.value+' mm drop'}
    {f.weight && ' · '+f.weight.value.grams+' g ('+(f.weight.value.sample??'sample size unknown')+')'}
    {f.stack && ' · heel / forefoot '+f.stack.value.heelMM+' / '+f.stack.value.forefootMM+' mm'}
    {f.foam && ' · '+f.foam.value.join(' / ')}
    {f.plate && ' · '+f.plate.value}
    {f.widths && ' · '+f.widths.value.join(', ')}
    {f.msrp && ' · launch MSRP '+f.msrp.value.currency+' '+f.msrp.value.amount}
    {row.conflict && ' · '+row.conflict}
    {f.sizeChart && <> · <a className="underline" href={f.sizeChart.value} target="_blank" rel="noreferrer">Maker’s size guide</a></>}
    {start && <strong className="block text-foreground">Starting point to try for this model only — men’s US {start.sizeUS}, {start.width}. Fit and stock are unconfirmed.</strong>}
  </p>;
}

export function Profile({fit,save,current}:{fit:FitProfile;save:(f:FitProfile)=>void;current?:string}){
  const [open,setOpen]=useState(false);
  const exact=variantFor('nb-880-v15',fit)??variantFor('nb-880-v16',fit);
  const known=shoeDatabase.find(s=>s.id===current);
  return <section className="rounded-2xl border border-border bg-card px-4 py-2 text-sm">
    <button type="button" className="min-h-11 w-full text-left font-semibold" aria-expanded={open} onClick={()=>setOpen(!open)}>
      {open?'Close':'Edit'} personal fit profile · optional {fit.market && ' · '+fit.market}
    </button>
    {open && <form className="mb-3 grid gap-3 sm:grid-cols-2 [&_select]:block [&_select]:w-full [&_select]:rounded-lg [&_select]:bg-secondary [&_select]:p-3 [&_input[type=number]]:block [&_input[type=number]]:w-full [&_input[type=number]]:rounded-lg [&_input[type=number]]:bg-secondary [&_input[type=number]]:p-3"
      onSubmit={e=>{
        e.preventDefault();
        const d=new FormData(e.currentTarget);
        const number=(field:string)=>Number(d.get(field))||undefined;
        save({market:(d.get('market')||undefined) as FitProfile['market'],sex:(d.get('sex')||undefined) as FitProfile['sex'],
          width:(d.get('width')||undefined) as FitProfile['width'],sizeUS:number('size'),lengthMM:number('length'),widthMM:number('breadth'),
          toeRoom:d.has('toe'),heelHold:d.has('heel')});
      }}>
      <p className="sm:col-span-2">These details stay on this page. Shared links reopen the original quiz. We use your usual size to check known exclusions, never to guess a conversion.</p>
      <label>Shopping market<select name="market" defaultValue={fit.market}><option value="">Unspecified</option>
        <option value="US">United States</option><option value="GB">United Kingdom</option><option value="CA">Canada</option><option value="AU">Australia</option><option value="SG">Singapore</option>
        <option value="AT">Austria</option><option value="BR">Brazil</option><option value="other">Other market</option></select></label>
      <label>Size chart<select name="sex" defaultValue={fit.sex}><option value="">Unspecified</option><option value="men">Men’s</option><option value="women">Women’s</option><option value="unisex">Unisex</option></select></label>
      <label>Usual US size {known && 'in '+known.model}<input type="number" step=".5" min="1" max="22" name="size" defaultValue={fit.sizeUS}/></label>
      <label>Required width<select name="width" defaultValue={fit.width}><option value="">Use quiz answer</option><option value="narrow">Narrow</option><option value="standard">Standard</option><option value="wide">Wide</option><option value="extra-wide">Extra wide</option></select></label>
      <label><input type="checkbox" name="toe" defaultChecked={fit.toeRoom}/> More toe room</label>
      <label><input type="checkbox" name="heel" defaultChecked={fit.heelHold}/> My heel slips</label>
      <p className="sm:col-span-2">For the men’s 880 family in the US or Australia, enter both measurements to look up an exact chart row. No sizing guess between rows.</p>
      <label>Foot length (mm)<input type="number" min="100" max="400" name="length" defaultValue={fit.lengthMM}/></label>
      <label>Foot width (mm)<input type="number" min="40" max="200" name="breadth" defaultValue={fit.widthMM}/></label>
      <button className="min-h-11 rounded-xl bg-primary font-bold text-primary-foreground">Apply fit profile</button>
      <button type="button" className="min-h-11 underline" onClick={()=>{save({});setOpen(false)}}>Clear details</button>
      <div role="status" className="sm:col-span-2">
        {exact && <Release row={exact} fit={fit}/>}
        {fit.lengthMM && (!exact || !startingSize(exact,fit)) && 'No exact chart match. Check size and width with the manufacturer.'}
        {fit.sizeUS && <p>US {fit.sizeUS} · stock by size unknown.</p>}
      </div>
    </form>}
  </section>;
}
export function TieChoice({question,value,choose}:{question:TieQuestion;value?:string;choose:(v:string)=>void}){
  return <fieldset className="rounded-2xl border border-primary/40 bg-card p-4 text-sm">
    <legend className="px-2 font-bold">{question.prompt} · optional</legend>
    <p>Based on catalog figures. Sample sizes may differ. Skip to keep every close match.</p>
    <div className="mt-2 flex flex-wrap gap-2">
      {[...question.options,{value:'skip',label:'Not sure',count:0}].map(o=>
        <button type="button" key={o.value} aria-pressed={value===o.value} className="min-h-11 rounded-xl border border-primary px-4 font-semibold aria-pressed:bg-primary aria-pressed:text-primary-foreground" onClick={()=>choose(o.value)}>
          {o.label}{o.count?' · '+o.count:''}
        </button>)}
    </div>
  </fieldset>;
}
export function CurrentComparison({id,pick}:{id?:string;pick:Shoe}){
  const pair=shoeDatabase.find(s=>s.id===id);
  if(!pair || pair.id===pick.id)return null;
  return <section className="space-y-2 rounded-2xl bg-card p-5 text-sm" aria-label="Compared with your current shoe">
    <h2 className="text-xl font-semibold">Compared with your {pair.brand} {pair.model}</h2>
    <p>{pair.model} · {pair.dropMM} mm drop · {pair.weightGrams} g · cushion {pair.cushioning}/10</p>
    <p>{pick.model} · {pick.dropMM} mm drop · {pick.weightGrams} g · cushion {pick.cushioning}/10</p>
    <p className="text-muted-foreground">These are catalog references. Sample sizes may differ. Try both pairs with the same socks to check heel hold and toe room.</p>
  </section>;
}
