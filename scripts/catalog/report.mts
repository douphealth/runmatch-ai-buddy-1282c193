import {readFileSync,writeFileSync,mkdirSync,appendFileSync} from 'node:fs';
import {allShoesIncludingHidden as all,shoeDatabase as active,isBuyable} from '../../src/lib/shoe-database';
import {BLOCKED_SOURCES, catalogRecord, releases, validateVariants} from '../../src/lib/catalog';
import {SHOE_FACTS} from '../../src/lib/shoe-facts';
import {getAmazonListingImage} from '../../src/lib/amazon-images';
import {isPlausibleMatch} from '../asin-match.mjs';
import {inspect,leads} from './intake.mts';
const json=(p:string)=>JSON.parse(readFileSync(p,'utf8'));
const merchants=json('src/lib/amazon-asin-cache.json');
const archived=json('scripts/catalog/legacy-ids.json');
const permits=json('scripts/catalog/permissions.json');
const reviewed=new Set(active.map(s=>s.id));
validateVariants(releases);
const records=all.map(s=>{
  const record=catalogRecord(s);
  const link=merchants[s.id];
  const photo=getAmazonListingImage(s);
  const title=String(link?.title??'');
  const sex=/unisex|men & women/i.test(title)?'unisex':/\bwomen/i.test(title)?'women':/\bmen/i.test(title)?'men':null;
  const width=title.match(/\b(extra wide|wide|medium|narrow|2E|4E)\b/i)?.[0]??null;
  const listing=link?.asin?{asin:link.asin,title:link.title,reportedSex:sex,reportedWidth:width,url:link.url,checked:link.resolvedAt,market:'US',
    matches:isPlausibleMatch(link.title,s.brand,s.model).ok && isBuyable(s) && photo?.shoeId===s.id &&
      link.url==='https://www.amazon.com/dp/'+link.asin+'?tag=papalex-gutf-20',
    variantReview:/\b(gtx|gts|wide|waterproof|woven|women|kids|junior|youth|2e|4e)\b/i.test(link.title)}:null;
  const variants=releases.filter(r=>r.id===s.id);
  const unknownFields=['launch','lifecycle','predecessor','successor','weight','dropMM','stack','foam','plate','widths','sizeChart','msrp'].filter(k=>!(k in record.fields));
  return {...record,unknownFields,active:reviewed.has(s.id),variants,listing,photo:photo?.url??null,
    reference:reviewed.has(s.id)?{dropMM:s.dropMM,grams:s.weightGrams,cushion:s.cushioning,wideListed:s.widthOptions,
      msrp:s.priceUSD,currency:'USD',date:null,kind:'legacy catalog, unverified unless independently sourced'}:null,
    pendingSource:s.sourceURL??SHOE_FACTS[s.id]?.source.url??null,
    needsReview:!variants.length||!listing?.matches||listing?.variantReview||!reviewed.has(s.id)};
});
validateVariants(records);
if(new Set(records.map(s=>s.id)).size!==all.length || reviewed.size!==json('src/lib/reviewed-models.json').length)
  throw Error('Duplicate or absent ID');
const baseline=new Set([...archived.active,...archived.pending]);
const initialActive=new Set(archived.active);
for(const s of all)if((!baseline.has(s.id) || (reviewed.has(s.id) && !initialActive.has(s.id))) && !releases.some(r=>r.id===s.id && Object.values(r.fields).some(f=>f.kind==='manufacturer' && f.url && f.checked)))
  throw Error('Missing primary evidence for '+s.id);
for(const r of releases){
  if(!Object.values(r.fields).some(f=>f.kind==='manufacturer' && f.url?.startsWith('https://') && f.checked && Number.isFinite(Date.parse(f.checked))))
    throw Error('Regional records must include primary evidence for '+r.id);
}
const tasks=new Map<string,{checked?:string;etag?:string;hash?:string}>();
for(const row of [...records,...releases])for(const field of Object.values(row.fields)){
  if(field.url)tasks.set(field.url,{checked:field.checked??undefined});
}
for(const p of permits)tasks.set(p.url,{...tasks.get(p.url),etag:p.etag,hash:p.hash});
const proposals=[],exceptions=[],hosts=new Set<string>();
const online=process.argv.includes('--weekly');
for(const [url,prior] of tasks){
  const host=new URL(url).hostname;
  const allowed=online && hosts.size<8 && !hosts.has(host);
  const result=await inspect(url,prior,allowed?permits:[]);
  if(allowed && result.status!=='fresh' && permits.some((p:any)=>p.url===url))hosts.add(host);
  if(result.proposal)proposals.push(result.proposal);
  if(result.stale){
    exceptions.push({url,status:result.status,prior});
    // Mark only the report copy. Reviewed values and verification dates are never overwritten.
    for(const row of [...records,...releases])for(const field of Object.values(row.fields)){
      if(field.url===url)field.stale=true;
    }
  }
}
const out='catalog-report';
mkdirSync(out,{recursive:true});
const queue=records.filter(r=>r.needsReview||r.unknownFields.length).map(r=>r.id);
const report={schema:1,records,regional:releases,blockedSources:BLOCKED_SOURCES,queue,generationLeads:leads(records,releases),exceptions,proposals};
writeFileSync(out+'/inventory.json',JSON.stringify(report,null,2)+'\n');
const summary={stored:all.length,active:active.length,brands:new Set(active.map(x=>x.brand)).size,
  pending:records.filter(s=>!s.active).map(s=>s.id),withSource:records.filter(r=>r.active &&
    (r.variants.length||Object.values(r.fields).some(f=>f.url))).length,
  blockedHosts:BLOCKED_SOURCES.length,
  listingReview:records.filter(s=>s.active && (!s.listing?.matches||s.listing.variantReview)).map(s=>s.id),
  generationLeads:report.generationLeads.length,queue:queue.length,exceptions,proposals};
console.log(JSON.stringify(summary,null,2).replaceAll('\n::','\n ::'));
if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,
  '### Proposed catalog review\n\n'+[summary.active+' active',queue.length+' need further review',exceptions.length+' exceptions',proposals.length+' proposed changes'].join(' · ')+'\n\nSee the run log. No records written.\n');