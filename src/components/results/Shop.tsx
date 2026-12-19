import type {Shoe} from '@/lib/shoe-database';
import Garage from '../Garage';
import {getAmazonLinkForShoe} from '@/lib/amazon-link';
import {track} from '@/lib/analytics';
export const disclosure='As an Amazon Associate, GearUpToFit earns from qualifying purchases. Links are affiliate links at no extra cost to you. Commission never affects rankings.';
export default function Shop({shoe:s,placement,position=1}:{shoe:Shoe;placement:string;position?:number}){
 const safe=(url?:string)=>url && /^https:\/\/(?:www\.)?amazon\.com\/dp\/[A-Z0-9]{10}\/?\?tag=papalex-gutf-20$/.test(url)?url:null;
 const base=safe(s.amazon_url)||getAmazonLinkForShoe(s.id,s.brand,s.model);
 const skip=s.skip_if||(!s.widthOptions?'you need a listed wide size.':s.category==='trail'?'you run exclusively on smooth roads.':!s.terrain.includes('trail')?'you need grip on technical trails.':s.dropMM>6?'you want a low drop of 6 mm or less.':'you prefer a higher drop than '+s.dropMM+' mm.');
 const choices=[["Shop Men's",s.amazon_url_men],["Shop Women's",s.amazon_url_women],...(s.widthOptions?[['Wide',s.amazon_url_wide]]:[])];
 return <div className="space-y-2 py-3 text-left whitespace-normal min-w-0">
 <p className="text-xs font-semibold">{s.fit && s.fit+' · '}{s.widthOptions?'Wide available':'Standard only'}</p>
 <p className="text-xs">Skip if {skip}</p>
 {base&&<><p className="text-xs font-semibold">Check Current Price on Amazon</p>
 <div className="flex flex-wrap gap-1">{choices.map(([label,url])=><a key={label} href={safe(url)||base} target="_blank" rel="noopener noreferrer sponsored" onClick={()=>track.affiliateClick({shoeId:s.id,brand:s.brand,model:s.model,placement,position})} className="flex-1 min-w-fit rounded-lg bg-primary text-primary-foreground text-center px-2 py-3 text-xs font-bold">{label}</a>)}</div>
 {choices.some(([,url])=>!safe(url))&&<p className="text-xs text-muted-foreground">Shared listing. Confirm version, width and size on Amazon.</p>}
 <p className="text-[11px] leading-relaxed text-muted-foreground">{disclosure}</p></>}
 <Garage shoe={s}/></div>
}
