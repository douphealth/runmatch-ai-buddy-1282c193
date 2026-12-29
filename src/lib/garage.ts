export const life = {'Daily EVA':650,'Supercritical':775,'Carbon Race':300,Trail:600};
export type Pair = {model:string; notes?:string; wear?:'fine'|'worn'|'uncomfortable'; category:keyof typeof life; km:number; weekly:number; estimated:boolean; date:number; unit:'km'|'mi'; link:string};
export function assess(pair:Pair,now=Date.now()){
  const km=pair.km+(pair.estimated ? Math.max(0,now-pair.date)/604800000*pair.weekly : 0);
  const max=life[pair.category], remaining=Math.max(0,max-km);
  const pct=Math.floor(100*km/max);
  return {pct,remaining,level:pair.wear==='worn'||pair.wear==='uncomfortable'||pct>=90?'RED':pct>=70?'AMBER':'GREEN',
    due:pair.weekly>0 ? new Date((pair.estimated?now:pair.date)+remaining/pair.weekly*604800000).toLocaleDateString('en-US',{month:'long',year:'numeric'}) : null};
}
