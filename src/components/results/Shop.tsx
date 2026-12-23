import type {Shoe} from '@/lib/shoe-database';
import Garage from '../Garage';
import {getAmazonLinkForShoe,getAmazonListingNote} from '@/lib/amazon-link';
import {track} from '@/lib/analytics';
export const disclosure='As an Amazon Associate, GearUpToFit earns from qualifying purchases. Links are affiliate links at no extra cost to you. Commission never affects rankings.';
/** `large`: the main card. Smaller cards say the same in one short line, because the full text is on the page already. */
export default function Shop({shoe:s,placement,position=1,large=false}:{shoe:Shoe;placement:string;position?:number;large?:boolean}){
 const safe=(url?:string)=>url && /^https:\/\/(?:www\.)?amazon\.com\/dp\/[A-Z0-9]{10}\/?\?tag=papalex-gutf-20$/.test(url)?url:null;
 const base=safe(s.amazon_url)||getAmazonLinkForShoe(s.id,s.brand,s.model);
 const note=getAmazonListingNote(s.id);
 const choices=[["Men's",s.amazon_url_men],["Women's",s.amazon_url_women],...(s.widthOptions?[['Wide',s.amazon_url_wide]]:[])];
 return <div className="min-w-0 space-y-2 text-left whitespace-normal">
 {s.fit&&<p className="text-xs font-semibold">{s.fit}</p>}
 {base?<><p className={large?'text-sm font-semibold':'text-xs font-semibold'}>Check price and sizes on Amazon</p>
 <div className="flex flex-wrap gap-2">{choices.map(([label,url])=><a key={label} href={safe(url)||base} target="_blank" rel="noopener noreferrer sponsored" aria-label={`${label} ${s.brand} ${s.model} on Amazon (affiliate link, opens in a new tab)`} onClick={()=>track.affiliateClick({shoeId:s.id,brand:s.brand,model:s.model,placement,position})} className={`flex flex-1 min-w-fit items-center justify-center rounded-xl bg-primary text-primary-foreground text-center font-bold hover:bg-primary/90 ${large?'min-h-14 px-5 text-base':'min-h-11 px-3 text-sm'}`}>{label}</a>)}</div>
 {choices.some(([,url])=>!safe(url))&&<p className="text-xs text-muted-foreground">{note?`Amazon lists the ${note}. `:''}All buttons may open the same listing. Confirm version, width and size there.</p>}
 <p className="text-xs leading-relaxed text-muted-foreground">{large?disclosure:'Affiliate link: we may earn a commission, at no extra cost to you.'}</p></>
 :<p className="text-xs text-muted-foreground">We have no checked Amazon listing for this model.</p>}
 <Garage shoe={s}/></div>
}
