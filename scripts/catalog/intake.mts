import robotsParser from 'robots-parser';
import {createHash} from 'node:crypto';
import {fresh, type Variant} from '../../src/lib/catalog';

type Permit={url:string; terms:string; permissionReviewed:string; format:'manufacturer'|'merchant'|'collection'; market:string; sku?:string};
type Stored={etag?:string; hash?:string; checked?:string};
const agent='GearUpToFitCatalog';
type Result={status:string; stale:boolean; prior:Stored; proposal?:unknown};
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function limited(res:Response){
  if(!res.ok||!res.body)throw Error('HTTP '+res.status);
  const reader=res.body.getReader(), chunks=[];
  let size=0;
  try {
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if((size+=value.length)>1500000)throw Error('response too large');
      chunks.push(value);
    }
    return Buffer.concat(chunks).toString();
  } finally {await reader.cancel()}
}

// Pass only editorially authorized, exact public endpoints. No discovery requests to arbitrary input URLs.
export async function inspect(url:string, prior:Stored, permissions:Permit[], request=fetch, wait=delay):Promise<Result>{
  const blocked=(status:string)=>({status,prior,stale:true});
  if(fresh(prior.checked??null,30))return {status:'fresh',prior,stale:false};
  const permit=permissions.find(p=>p.url===url && p.terms && fresh(p.permissionReviewed,90));
  if(!permit)return blocked('manual review — terms or feed permission missing');
  try {
    const target=new URL(url);
    if(target.protocol!=='https:' || target.username || target.password || target.port ||
       !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(target.hostname) || /(?:^|\.)(?:localhost|local|internal)$/.test(target.hostname))
      return blocked('restricted endpoint');
    const get=(href:string,headers:Record<string,string>={})=>request(href,{
      headers:{'User-Agent':agent,...headers},redirect:'error',signal:AbortSignal.timeout(8000),credentials:'omit'});
    const policy=target.origin+'/robots.txt';
    const raw=await limited(await get(policy));
    if(!/^\s*user-agent\s*:/im.test(raw))return blocked('unknown robots policy');
    const robots=robotsParser(policy,raw);
    if(robots.isAllowed(url,agent)!==true)return blocked('robots disallow');
    const pause=Math.max(3000,1000*(robots.getCrawlDelay(agent)??0));
    if(pause>30000)return blocked('crawl delay outside quota');
    await wait(pause);
    const res=await get(url,prior.etag?{'If-None-Match':prior.etag}:{});
    if(res.status===304 && prior.etag)return {status:'unchanged',prior,stale:false};
    const body=await limited(res);
    const hash=createHash('sha256').update(body).digest('hex');
    if(hash===prior.hash)return {status:'unchanged',prior,stale:false};
    const data=permit.format==='merchant'?JSON.parse(body):
      [...body.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(m=>JSON.parse(m[1]));
    const items=[data].flat(2).flatMap(x=>x['@graph']??x.itemListElement?.map((y:any)=>y.item??y)??[x]);
    const candidates=items.filter(x=>x && typeof x.name==='string' && typeof x.sku==='string' &&
      (permit.format==='merchant'? x.market===permit.market : x['@type']==='Product') &&
      (permit.format==='collection' || (!!permit.sku && x.sku===permit.sku)));
    if(!candidates.length)return blocked('missing exact product or SKU');
    const changes=candidates.slice(0,40).map(x=>({sku:x.sku,name:x.name,market:permit.market,
      brand:x.brand?.name??x.brand??null,weight:x.weight??null,attributes:x.additionalProperty??null,
      offer:permit.format==='merchant'?{currency:x.currency,amount:x.amount,size:x.size,width:x.width,sex:x.sex,stock:x.stock}:null}));
    return {prior,status:'review required',stale:true,proposal:{url,hash,etag:res.headers.get('etag'),changes}};
  }catch(e){return blocked(e instanceof Error && /^HTTP \d{3}$/.test(e.message)?e.message:'unavailable or malformed')}
}

// A release lead is an exception to verify, never a replacement applied by a parser.
export function leads(records:Variant[], verified:Variant[]=[]){
  const known=new Set([...records,...verified].filter(r=>r.fields.predecessor?.url).map(r=>`${r.fields.predecessor!.value}->${r.id}`));
  return records.flatMap(a=>records.filter(b=>a.id!==b.id &&
    a.family.toLowerCase()===b.family.toLowerCase() &&
    a.brand===b.brand && a.edition===b.edition && a.sex===b.sex && a.market===b.market &&
    a.version && b.version && Number(b.version)>Number(a.version))
    .sort((x,y)=>Number(x.version)-Number(y.version)).slice(0,1)
    .filter(b=>!known.has(`${a.id}->${b.id}`))
    .map(b=>({from:a.id,to:b.id,market:b.market,status:'verify generation and market'})));
}