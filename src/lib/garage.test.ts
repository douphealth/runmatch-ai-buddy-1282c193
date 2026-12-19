import {test,expect} from 'vitest';
import {assess,life} from './garage';
test('garage thresholds, elapsed weeks and projection',()=>{
 for(const category of Object.keys(life) as (keyof typeof life)[]){
   const max=life[category];
   const p={category,date:0,model:'shoe',link:'',unit:'km' as const,km:0,weekly:20,estimated:false};
   expect(assess({...p,km:max*.69}).level).toBe('GREEN');
   expect(assess({...p,km:max*70/100}).level).toBe('AMBER');
   expect(assess({...p,km:max*.9}).level).toBe('RED');
   expect(assess({...p,estimated:true},604800000).remaining).toBe(max-20);
 }
});
