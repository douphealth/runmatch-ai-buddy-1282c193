import { EvidenceNote } from './Advisor';
import type { FitProfile } from '@/lib/catalog';
import type {Shoe} from '@/lib/shoe-database';
import Garage from '../Garage';
import {listingForProfile} from '@/lib/amazon-link';
import {track} from '@/lib/analytics';
export const disclosure='As an Amazon Associate, GearUpToFit earns from qualifying purchases. Links are affiliate links at no extra cost to you. Commission never affects rankings.';
/** `large`: the main card. Smaller cards say the same in one short line, because the full text is on the page already. */
export default function Shop({shoe:s,fit={},placement,position=1,large=false}:{shoe:Shoe;fit?:FitProfile;placement:string;position?:number;large?:boolean}){
 const base=listingForProfile(s.id,fit);
 return <div className="min-w-0 space-y-2 text-left whitespace-normal">
 <EvidenceNote shoe={s} fit={fit}/>
 {s.fit&&<p className="text-xs font-semibold">{s.fit}</p>}
 {base?<><p className={large?'text-sm font-semibold':'text-xs font-semibold'}>Amazon US · size and width unverified</p>
 <a href={base} target="_blank" rel="noopener noreferrer sponsored" aria-label={'Check current price for '+s.brand+' '+s.model+' on Amazon US (affiliate link)'} onClick={()=>track.affiliateClick({shoeId:s.id,brand:s.brand,model:s.model,placement,position})} className="flex min-h-11 items-center justify-center rounded-xl bg-primary px-3 text-center font-bold text-primary-foreground">Check current price</a>
 <p className="text-xs leading-relaxed text-muted-foreground">{large?disclosure:'Affiliate link: we may earn a commission, at no extra cost to you.'}</p></>
 :<p className="text-xs text-muted-foreground">No verified offer for this selection. Check current price with the manufacturer.</p>}
 <Garage shoe={s}/></div>
}
