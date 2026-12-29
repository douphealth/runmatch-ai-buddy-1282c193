import {useState,useRef} from 'react';
import {flushSync} from 'react-dom';
import {assess,life,type Pair} from '@/lib/garage';
import type {Shoe} from '@/lib/shoe-database';
import {assetPath} from '@/lib/asset-path';
const key='runmatch-garage-v1';
const category=(s:Shoe):Pair['category']=>s.category==='trail'?'Trail':s.category==='race'?'Carbon Race':s.category==='speed'?'Supercritical':'Daily EVA';
const name=(s:Shoe)=>s.brand+' '+s.model;
export default function Garage({shoe}:{shoe?:Shoe}){
 const ref=useRef<HTMLDialogElement>(null);
 const [pairs,set]=useState<Pair[]>([]),[db,load]=useState<Shoe[]>([]),[error,warn]=useState('');
 const [draft,edit]=useState<Pair|null>(null);
 // The dialog is empty until it is opened: every shoe card has one, and a closed copy would add a second "My Shoe Garage" heading to the page.
 const [shown,show]=useState(false);
 function store(rows:Pair[]){
   try{localStorage.setItem(key,JSON.stringify(rows));set(rows);warn('');return true}
   catch{warn('Enable browser storage to save your garage.');return false}
 }
 function open(){
   flushSync(()=>show(true));
   ref.current?.showModal();
   import('@/lib/shoe-database').then(m=>load(m.shoeDatabase)).catch(()=>warn('Autocomplete unavailable. Enter a model manually.'));
   try{
    const rows:Pair[]=JSON.parse(localStorage.getItem(key)||'[]');
    set(rows);
    if(shoe){
      const existing=rows.find(p=>p.model===name(shoe));
      if(!existing) store([{model:name(shoe),category:category(shoe),km:0,weekly:0,unit:'km',date:Date.now(),estimated:false,link:location.pathname+location.search},...rows]);
    }
   }catch{warn('Garage storage unavailable.')}
 }
 function save(e:React.FormEvent<HTMLFormElement>){
   e.preventDefault();const form=e.currentTarget, values=new FormData(form);
   const get=(k:string)=>String(values.get(k)||'');
   const model=get('model').trim(), unit=get('unit') as Pair['unit'], scale=unit==='mi'?1.609344:1;
   const weekly=Number(get('weekly'))*scale, estimated=!get('distance');
   const date=estimated?Date.parse(get('month')+'-01T00:00:00Z'):Date.now();
   if(!model || (estimated && (!weekly || !Number.isFinite(date) || date>Date.now())))return warn('Enter distance, or a past purchase month and weekly distance.');
   const old=pairs.find(p=>p.model===model);
   const pair:Pair={model,unit,notes:get('notes').slice(0,240),wear:get('wear') as Pair['wear'],category:get('category') as Pair['category'],km:Number(get('distance'))*scale,weekly,estimated,date,link:old?.link||(location.pathname.includes('/results/')?location.pathname+location.search:'')};
   if(store([pair,...pairs.filter(p=>p!==draft&&p!==old)])){form.reset();edit(null)}
 }
 return <><button type="button" className="garage-btn" onClick={open}>{shoe?'Save to My Shoe Garage':'My Shoe Garage'}</button>
 <dialog ref={ref} aria-label="My Shoe Garage" className="garage" onClose={()=>{edit(null);show(false)}}>{shown&&<>
 <div className="flex items-center justify-between"><h2 className="font-bold text-xl">My Shoe Garage</h2><button type="button" className="p-3" onClick={()=>ref.current?.close()}>Close</button></div>
 <p className="text-sm text-muted-foreground">Saved on this browser only. Enter totals manually or estimate from the first of the purchase month.</p>
 <form key={draft?.model||'new'} onSubmit={save} className="grid gap-3 my-4 text-sm">
 <label>Shoe model<input name="model" defaultValue={draft?.model} required list="garage-models" maxLength={90} onChange={e=>{const s=db.find(s=>name(s)===e.target.value);if(s)(e.target.form!.elements.namedItem('category') as HTMLSelectElement).value=category(s)}}/></label>
 <datalist id="garage-models">{db.map(s=><option key={s.id} value={name(s)}/>)}</datalist>
 <div className="grid grid-cols-[1fr_80px] gap-2"><label>Category<select name="category" defaultValue={draft?.category}>{Object.keys(life).map(k=><option key={k}>{k}</option>)}</select></label>
 <label>Unit<select name="unit" defaultValue={draft?.unit}><option>km</option><option>mi</option></select></label></div>
 <label>Fit notes (this browser only)<input name="notes" maxLength={240} defaultValue={draft?.notes}/></label>
 <label>Wear and comfort<select name="wear" defaultValue={draft?.wear}><option value="fine">Comfortable, grip seems fine</option><option value="worn">Grip or sole looks worn</option><option value="uncomfortable">Comfort has changed</option></select></label>
 <label>Logged distance<input name="distance" type="number" step="any" min="0" max="20000" defaultValue={draft&&!draft.estimated?draft.km/(draft.unit==='mi'?1.609344:1):''}/></label>
 <label>Or purchase month<input name="month" type="month" defaultValue={draft?.estimated?new Date(draft.date).toISOString().slice(0,7):''}/></label>
 <label>Weekly distance in this pair<input type="number" name="weekly" min="0" max="500" step="any" defaultValue={draft?draft.weekly/(draft.unit==='mi'?1.609344:1):''}/></label>
 <button className="rounded-xl bg-primary text-primary-foreground font-bold p-3">{draft?'Update pair':'Log pair'}</button>
 <span role="alert">{error}</span></form>
 {pairs.map(p=>{const a=assess(p);return <article key={p.model} className="border-t py-4 text-sm">
 <strong>{p.model}</strong><p className="break-words">{p.notes}</p><p>{a.level} · {a.pct}% of rough mileage guide {p.estimated?'(estimated mileage)':''}</p>
 <progress value={Math.min(100,a.pct)} max="100" className="w-full" style={{accentColor:a.level==='RED'?'#f55':a.level==='AMBER'?'#fb3':'#20bd88'}}/>
 <p>{Math.round(a.remaining/(p.unit==='mi'?1.609344:1))} {p.unit} to a rough mileage checkpoint. Wear varies. Check comfort and grip now.</p>
 {a.level!=='GREEN'&&<a href={p.link||assetPath('/')} onClick={()=>ref.current?.close()} className="underline">{a.level==='RED'?'Review wear and comfort before your next run':'Start breaking in a replacement'} · {p.link?'View shortlist':'Find matches'}</a>}
 <div className="flex gap-5 mt-2"><button onClick={()=>{edit(p);ref.current?.scrollTo(0,0)}}>Edit mileage and fit</button><button onClick={()=>store(pairs.filter(x=>x!==p))}>Remove</button></div></article>})}
 </>}</dialog></>
}
