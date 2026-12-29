import type { Shoe } from './shoe-database';
import { FACTS_CHECKED, SHOE_FACTS } from './shoe-facts';

export type Market = 'US'|'AT'|'AU'|'SG'|'BR'|'other';
export type Sex = 'men'|'women'|'unisex';
export type Width = 'standard'|'wide'|'extra-wide'|'narrow';
export type Lifecycle = 'announced'|'current'|'previous'|'discontinued'|'unknown';
type Source = { kind:'manufacturer'|'lab'|'editorial'|'retailer'; url:string|null; checked:string|null; stale?:boolean };
export type Evidence<T> = Source & { value:T };
type Specs = {
  launch:string; lifecycle:Lifecycle; predecessor:string; successor:string;
  weight:{grams:number; sex:Sex|null; sample:string|null}; dropMM:number;
  stack:{heelMM:number; forefootMM:number; basis:string}; foam:string[]; plate:string;
  widths:Width[]; sizeChart:string; use:string[]; terrain:string[];
  msrp:{amount:number; currency:string; date:string|null};
};
export type Variant = {
  schema:1; id:string; brand:string; family:string; version:string|null;
  market:Market|null; sex:Sex|null; sku:string|null; edition:string|null;
  fields:{[K in keyof Specs]?:Evidence<Specs[K]>};
  unavailable?:Evidence<{market?:boolean; widths?:Width[]; sizesUS?:number[]}>;
  conflict?:string;
};
export type FitProfile = {
  market?:Market; sex?:Sex; width?:Width; sizeUS?:number; lengthMM?:number; widthMM?:number;
  toeRoom?:boolean; heelHold?:boolean;
};
export type Offer = { id:string; sku:string; market:Market; sex:Sex; width:Width; sizeUS:number;
  currency:string; amount:number; retailer:string; url:string; checked:string; inStock:boolean };
export function fresh(date:string|null, days=180, now=Date.now()) {
  const age = now - Date.parse(date ?? '');
  return age >= 0 && age <= days * 86400000;
}
export function exactOffer(offer:Offer, row:Variant, fit:FitProfile, now=Date.now()) {
  return offer.id===row.id && !!row.sku && row.sku===offer.sku && row.sex===offer.sex &&
    offer.sex===fit.sex && offer.market===row.market && row.market===fit.market &&
    offer.width===fit.width && offer.sizeUS===fit.sizeUS && offer.inStock && !!offer.retailer &&
    /^https:\/\//.test(offer.url) && offer.amount>0 && Number.isFinite(offer.amount) &&
    ({US:'USD',BR:'BRL',AT:'EUR',AU:'AUD',SG:'SGD',other:''})[offer.market]===offer.currency &&
    !!offer.currency && fresh(offer.checked,1,now);
}
export function identify(model:string) {
  // Retain qualifiers and family numbers (GTS, GTX, 880, GT-2000). Never infer a replacement from the year.
  const m = model.trim().replace(/^Adizero /i,'').match(/^(.+?) v?(\d{1,2})$/i);
  return { family:m?.[1] ?? model, version:m?.[2] ?? null };
}
function attributed<T>(value:T, url:string, checked='2026-12-29'):Evidence<T> {
  return { value, url, checked, kind:'manufacturer' };
}
const asicsPress='https://corp.asics.com/en/press/article/comfort-that-moves-body-and-mind-asics-launches-the-new-gel-nimbustm-29-shoe';
const at='https://www.asics.com/at/en-at/gel-nimbus-29/p/1011C302-002.html';
const us28='https://www.asics.com/us/en-us/gel-nimbus-28/p/ANA_1011C127-001.html';
const on='https://www.on.com/en-br/products/cloudflyer-5-3me3001/mens';
const us15='https://www.newbalance.com/pd/fresh-foam-x-880v15/M880V15-48603.html';
const au='https://www.newbalance.com.au/pd/880v16/M880V16_RU-FTW-851413.html?dwvar_M880V16__RU-FTW-851413_style=M88049P';
const sg='https://www.newbalance.com.sg/men/shoes/M880V16_RU-FTW-851413.html?dwvar_M880V16__RU-FTW-851413_style=M88049P';
const mass=(grams:number,url:string)=>attributed({grams,sex:'men' as const,sample:null},url);
const nb={schema:1,brand:'New Balance',family:'880',sex:'men',edition:null} as const;
const nimbus={schema:1,brand:'Asics',family:'Gel-Nimbus',edition:null} as const;
export const releases:Variant[]=[
  {...nimbus,id:'asics-gel-nimbus-28',version:'28',market:'US',sex:'men',sku:'1011C127-001',
    fields:{dropMM:attributed(8,us28),weight:mass(281,us28),foam:attributed(['FF BLAST PLUS'],us28)}},
  {...nimbus,id:'asics-gel-nimbus-29',version:'29',market:null,sex:null,sku:null,
    fields:{lifecycle:attributed('announced',asicsPress),predecessor:attributed('asics-gel-nimbus-28',asicsPress),foam:attributed(['FF LUXE PLUS'],asicsPress)}},
  {...nimbus,id:'asics-gel-nimbus-29',version:'29',market:'AT',sex:'men',sku:'1011C302-002',
    fields:{lifecycle:attributed('current',at),dropMM:attributed(8,at),foam:attributed(['FF LUXE PLUS'],at),widths:attributed(['standard'],at)},
    conflict:'Manufacturer gram and ounce labels disagree. Weight withheld.'},
  {schema:1,id:'on-cloudflyer-5',brand:'On',family:'Cloudflyer',version:'5',market:'BR',sex:'men',sku:'3ME3001',edition:null,
    fields:{dropMM:attributed(9,on),weight:mass(320,on)}},
  {...nb,id:'nb-880-v15',version:'15',market:'US',sku:'M880F15',
    fields:{dropMM:attributed(6,us15),weight:mass(299,us15),foam:attributed(['Fresh Foam X'],us15),
      widths:attributed(['narrow','standard','wide','extra-wide'],us15),sizeChart:attributed(us15,us15)}},
  {...nb,id:'nb-880-v16',version:'16',market:'AU',sku:'M88049P',
    fields:{lifecycle:attributed('current',au),predecessor:attributed('nb-880-v15',au),weight:mass(309,au),
      foam:attributed(['Fresh Foam X'],au),widths:attributed(['standard','wide','extra-wide'],au),sizeChart:attributed(au,au)}},
  {...nb,id:'nb-880-v16',version:'16',market:'SG',sku:'M88049P',
    fields:{lifecycle:attributed('current',sg),predecessor:attributed('nb-880-v15',sg),weight:mass(309,sg),
      foam:attributed(['Fresh Foam X'],sg),widths:attributed(['wide'],sg)}},
];

export function catalogRecord(s:Shoe):Variant {
  const f=SHOE_FACTS[s.id];
  const fields:Variant['fields']={};
  if(f?.source.via==='page' && f.source.url) {
    const source=<T,>(v:T)=>attributed(v,f.source.url!,FACTS_CHECKED);
    if(f.weightG)fields.weight=source({grams:f.weightG,sample:f.weightSize??null,sex:f.weightSize?.startsWith("men's")?'men':null});
    if(f.heelMM && f.forefootMM)fields.stack=source({heelMM:f.heelMM,forefootMM:f.forefootMM,basis:'manufacturer'});
    if(f.foams)fields.foam=source(f.foams);
    if(f.plate)fields.plate=source(f.plate);
    if(f.launchUSD)fields.msrp=source({amount:f.launchUSD,currency:'USD',date:null});
  }
  const editorial={kind:'editorial',url:null,checked:s.lastVerified??null} as const;
  fields.use={...editorial,value:s.bestFor};
  fields.terrain={...editorial,value:s.terrain};
  return {schema:1,id:s.id,brand:s.brand,...identify(s.model),sex:fields.weight?.value.sex??null,sku:null,market:null,edition:null,fields};
}
export function variantFor(id:string,fit:FitProfile, rows=releases) {
  return rows.find(r=>r.id===id && r.market===fit.market && r.sex===fit.sex);
}
export function allowsVariant(row:Variant|undefined, fit:FitProfile) {
  if(row?.fields.lifecycle?.value==='announced')return false;
  if(row?.fields.widths && fit.width && !row.fields.widths.value.includes(fit.width))return false;
  const block=row?.unavailable;
  if(block && !block.stale && fresh(block.checked,1)) {
    if(block.value.market || (fit.width && block.value.widths?.includes(fit.width)) ||
      (fit.sizeUS && block.value.sizesUS?.includes(fit.sizeUS)))return false;
  }
  // An extra-wide request requires positive width evidence. A generic wide flag is insufficient.
  if(fit.width==='extra-wide'||fit.width==='narrow')return !!row?.fields.widths?.value.includes(fit.width) && !row.fields.widths.stale && fresh(row.fields.widths.checked);
  return true;
}

// Explicit rows from the US and AU men's 880 charts. No interpolation, cross-brand conversion or stock inference.
const widthsMM = [[99,103,106],[100,104,107],[101,105,108],[102,106,109],[104,107,110],
  [105,108,111],[106,109,113],[107,110,114],[108,111,115],[109,113,116],[110,114,117]];
export function startingSize(row:Variant,fit:FitProfile) {
  const chart=row.fields.sizeChart;
  if(!chart || chart.stale || !fresh(chart.checked) || fit.sex!=='men' || fit.market!==row.market ||
    !fit.lengthMM || !fit.widthMM || ![us15,au].includes(chart.value) || variantFor(row.id,fit)?.sku!==row.sku)return;
  const index=(fit.lengthMM-250)/5;
  const col=widthsMM[index]?.indexOf(fit.widthMM);
  if(col===undefined || col<0)return;
  const width:Width=(['standard','wide','extra-wide'] as const)[col];
  if(!row.fields.widths?.value.includes(width) || (fit.width && fit.width!==width) || (fit.toeRoom && width==='standard'))return;
  return {sizeUS:7+index/2,width};
}
export function validateVariants(rows:Variant[]) {
  const seen=new Set<string>();
  for(const r of rows) {
    const key=[r.id,r.market,r.sex,r.sku,r.edition].join('|');
    if(seen.has(key))throw Error('Duplicate variant '+key);
    seen.add(key);
    const {stack,dropMM,weight,predecessor}=r.fields;
    if(weight && (!(weight.value.grams>0) || weight.value.sex!==r.sex))throw Error('Weight basis '+key);
    if(stack && dropMM && stack.url && stack.url===dropMM.url && stack.checked===dropMM.checked &&
      stack.value.basis===dropMM.kind && Math.abs(stack.value.heelMM-stack.value.forefootMM-dropMM.value)>0.01)
      throw Error('Inconsistent drop '+key);
    if(predecessor && (!predecessor.url || predecessor.value===r.id ||
      !rows.some(x=>x.id===predecessor.value && x.family===r.family && x.brand===r.brand && x.edition===r.edition &&
        (!x.sex || !r.sex || x.sex===r.sex) && Number(x.version)<Number(r.version))))throw Error('Invalid predecessor '+key);
  }
}