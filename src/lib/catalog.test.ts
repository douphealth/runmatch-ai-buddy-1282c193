import {describe,it,expect,vi,afterEach} from 'vitest';
import {BLOCKED_SOURCES,catalogRecord,exactOffer,fresh,releases,startingSize,validateVariants,variantFor,allowsVariant,type Offer} from './catalog';
import {getNewerVersion,parseModel} from './shoe-insights';
import {buildShortlist,buildRotation,compute} from './shortlist';
import {allShoesIncludingHidden as all,shoeDatabase as active,isBuyable} from './shoe-database';
import {defaultAnswers,encodeAnswers} from './quiz-data';
import {inspect,leads} from '../../scripts/catalog/intake.mts';
import {assess} from './garage';

afterEach(()=>vi.useRealTimers());
const road={...defaultAnswers,terrain:'road',paceGoal:'moderate',footType:'neutral',distance:'mixed',pronation:'unsure',weeklyMileage:30,feel:'unsure'};
const get=(id:string)=>all.find(s=>s.id===id)!;
describe('reviewed catalog and regional variants',()=>{
  it('resolves an announced replacement regardless of merchant status',()=>{
    expect(isBuyable(get('asics-gel-nimbus-29'))).toBe(false);
    expect(getNewerVersion(get('asics-gel-nimbus-28'))?.id).toBe('asics-gel-nimbus-29');
    expect(active.some(s=>s.id==='asics-gel-nimbus-29')).toBe(false);
    expect(releases.find(r=>r.market==='AT')!.fields.weight).toBeUndefined();
    expect(releases.find(r=>r.market==='AT')!.fields.foam?.value).toContain('FF LUXE PLUS');
    expect(get('on-cloudflyer-5').dropMM).toBe(9);
    expect(all.length).toBeGreaterThanOrEqual(218);
    expect(active.every(s=>catalogRecord(s).fields.terrain?.kind==='editorial')).toBe(true);
    validateVariants(releases);
  });
  it('keeps variant qualifiers, markets and measurement bases distinct',()=>{
    expect(parseModel({brand:'Brooks',model:'Glycerin GTS 22'}).family).not.toBe('glycerin');
    expect(leads(releases)).toEqual([]);
    const r=variantFor('nb-880-v15',{sex:'men',market:'US'})!;
    expect(()=>validateVariants([r,r])).toThrow('Duplicate');
    const bad={...r,fields:{...r.fields,stack:{...r.fields.dropMM!,value:{heelMM:39,forefootMM:30,basis:'manufacturer'}}}};
    expect(()=>validateVariants([bad])).toThrow('Inconsistent');
    bad.fields.stack.value.basis='lab';
    expect(()=>validateVariants([bad])).not.toThrow();
    expect(variantFor('nb-880-v16',{market:'US',sex:'men'})).toBeUndefined();
    expect(variantFor('nb-880-v16',{market:'AU',sex:'women'})).toBeUndefined();
    expect(variantFor('nb-880-v16',{market:'SG',sex:'men'})?.sku).toBe('M88049P');
    expect(fresh(null)).toBe(false);
    expect(fresh('bad')).toBe(false);
    expect(fresh('2001-01-01')).toBe(false);
  });
  it('offers only exact chart and fresh merchant matches',()=>{
    vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-29T15:00Z'));
    try{
      const fit={market:'US',sex:'men',lengthMM:270,widthMM:110,width:'extra-wide',sizeUS:9} as const;
      const r=variantFor('nb-880-v15',fit)!;
      expect(startingSize(r,fit)).toEqual({sizeUS:9,width:'extra-wide'});
      expect(startingSize(r,{...fit,lengthMM:271})).toBeUndefined();
      expect(startingSize(r,{...fit,sex:'women'})).toBeUndefined();
      const offer:Offer={...fit,sku:r.sku!,id:r.id,amount:123,currency:'USD',url:'https://test.invalid/',retailer:'fixture',checked:'2026-12-29T08:00Z',inStock:true};
      expect(exactOffer(offer,r,fit)).toBe(true);
      for(const diff of [{sex:'women' as const},{width:'standard' as const},{sizeUS:7},{currency:'EUR'},{amount:-1},{sku:'wrong'},{checked:'2026-12-27'},{inStock:false}])
        expect(exactOffer({...offer,...diff},r,fit)).toBe(false);
      expect(allowsVariant({...r,unavailable:{...r.fields.dropMM!,value:{sizesUS:[9]}}},fit)).toBe(false);
    }finally{vi.useRealTimers()}
  });
});
describe('fit and compatibility',()=>{
  it('preserves honest ties and asks at most one useful question',()=>{
    const first=buildShortlist(road);
    expect(first.question).toBeDefined();
    expect(first.tied).toBeGreaterThan(10);
    for(const o of first.question!.options){
      const narrowed=buildShortlist({...road,preference:o.value});
      expect(narrowed.tied).toBe(o.count);
      expect(narrowed.tied).toBeLessThan(first.tied);
      expect(narrowed.question).toEqual(first.question);
    }
    expect(buildShortlist({...road,preference:'skip'}).picks).toEqual(first.picks);
    expect(compute(road,[]).picks).toEqual([]);
    expect(compute(road,[{...get('nike-pegasus-41'),amazonASIN:'',amazon_url:undefined}]).picks).toHaveLength(1);
    expect(buildShortlist({...road,terrain:'trail',budget:['under-100'],footType:'wide'}).picks.map(p=>p.scored.shoe.id)).toEqual(['asics-gel-venture-11']);
    expect(buildShortlist({...road,paceGoal:'race',budget:['under-100']}).picks.every(p=>['race','speed'].includes(p.scored.shoe.category))).toBe(true);
    expect(buildShortlist({...road,currentShoe:'asics-gel-nimbus-28',currentShoeIssues:['none']}).keep?.current.id).toBe('asics-gel-nimbus-28');
  });
  it('handles extra width, heel slip and safety without exporting personal details',()=>{
    vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-29T15:00Z'));
    const fitProfile={width:'extra-wide',market:'US',sex:'men',widthMM:110,sizeUS:9,heelHold:true} as const;
    const a={...road,fitProfile};
    const widePicks=buildShortlist(a).picks.map(p=>p.scored.shoe.id);
    expect(widePicks).toContain('nb-880-v15');
    expect(widePicks.every(id=>variantFor(id,fitProfile)?.fields.widths?.value.includes('extra-wide'))).toBe(true);
    expect(buildShortlist(a).notes.join(' ')).toContain('heel');
    expect(buildShortlist({...a,fitProfile:{...fitProfile,market:'SG'}}).picks).toHaveLength(0);
    expect(encodeAnswers({...a,injuries:['numb-feet']})).toBe(encodeAnswers(road));
    expect(buildRotation({...road,injuries:['red-flag']})).toEqual({primary:null,speed:null,longRun:null});
    expect(assess({model:'x',km:1,category:'Daily EVA',date:0,estimated:false,link:'',unit:'km',weekly:0,wear:'worn'}).level).toBe('RED');
  });
  it('covers verified mixed-terrain and non-spike track profiles without violating constraints',()=>{
    const mixedBudgetWide=buildShortlist({...road,terrain:'mixed',paceGoal:'easy',budget:['under-100'],footType:'wide'});
    expect(mixedBudgetWide.picks.map(p=>p.scored.shoe.id)).toContain('asics-gel-venture-11');
    const mixedTempo=buildShortlist({...road,terrain:'mixed',paceGoal:'tempo',budget:['100-150']});
    expect(mixedTempo.picks.length).toBeGreaterThanOrEqual(1);
    expect(mixedTempo.picks.every(p=>p.scored.shoe.terrain.includes('road') && p.scored.shoe.terrain.includes('trail') && p.scored.shoe.category==='speed')).toBe(true);
    const mixedStability=buildShortlist({...road,terrain:'mixed',paceGoal:'moderate',pronation:'overpronation',budget:['150-200']});
    expect(mixedStability.picks.map(p=>p.scored.shoe.id)).toContain('saucony-guide-tr');
    const trackEasyWide=buildShortlist({...road,terrain:'track',paceGoal:'easy',footType:'wide',budget:['under-100']});
    expect(trackEasyWide.picks.length).toBeGreaterThanOrEqual(1);
    expect(trackEasyWide.picks.every(p=>p.scored.shoe.terrain.includes('track') && p.scored.shoe.widthOptions && !['speed','race'].includes(p.scored.shoe.category))).toBe(true);
    expect(trackEasyWide.notes.join(' ')).toContain('No track spikes');
    const trackRaceBudget=buildShortlist({...road,terrain:'track',paceGoal:'race',budget:['under-100']});
    expect(trackRaceBudget.picks.map(p=>p.scored.shoe.id)).toEqual(['brooks-draft-xc-spikeless']);
    const inspire21=releases.find(r=>r.id==='mizuno-wave-inspire-21')!;
    expect(inspire21.fields.weight).toBeUndefined();
    expect(inspire21.fields.stack).toBeUndefined();
    expect(inspire21.conflict).toMatch(/withheld/i);
    expect(BLOCKED_SOURCES.length).toBeGreaterThanOrEqual(7);
  });
});
describe('review-only source adapters',()=>{
  it('does not fetch unapproved pages and retains the prior state on blocked or partial failure',async()=>{
    const url='https://maker.example/product';
    const prior={checked:'2000-01-01',etag:'abc'};
    const permission={url,terms:'fixture',permissionReviewed:new Date().toISOString(),format:'manufacturer' as const,sku:'S',market:'US'};
    const wait=async()=>{};
    const request=vi.fn();
    expect((await inspect(url,prior,[],request,wait)).stale).toBe(true);
    expect(request).not.toHaveBeenCalled();
    request.mockResolvedValueOnce(new Response('User-agent: *\nDisallow: /'));
    expect((await inspect(url,prior,[permission],request,wait)).status).toContain('robots');
    for(const reply of [new Response('',{status:403}),new Response('',{status:429}),new Response('wrong SKU'),new Response('<script type="application/ld+json">{"@type":"Product","sku":"S","name":"Shoe"}</script>')]){
      request.mockResolvedValueOnce(new Response('User-agent: *\nAllow: /')).mockResolvedValueOnce(reply);
      const r=await inspect(url,prior,[permission],request,wait);
      expect(r.prior).toEqual({checked:'2000-01-01',etag:'abc'});
      expect(r.stale).toBe(true);
      expect(!!r.proposal).toBe(r.status==='review required');
    }
    const offer=JSON.stringify([{sku:'S',name:'Shoe',market:'US',amount:20,currency:'USD'}]);
    request.mockResolvedValueOnce(new Response('User-agent: *\nAllow: /')).mockResolvedValueOnce(new Response(offer));
    const review=await inspect(url,prior,[{...permission,format:'merchant'}],request,wait);
    expect(review.proposal).toMatchObject({changes:[{sku:'S',market:'US',offer:{amount:20,currency:'USD'}}]});
    request.mockResolvedValueOnce(new Response('User-agent: *\nAllow: /')).mockResolvedValueOnce(new Response(null,{status:304}));
    expect((await inspect(url,prior,[permission],request,wait)).status).toBe('unchanged');
    expect(request.mock.calls.at(-1)?.[1].headers['If-None-Match']).toBe('abc');
  });
});