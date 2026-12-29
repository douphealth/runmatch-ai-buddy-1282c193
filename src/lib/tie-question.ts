import type { Shoe } from './shoe-database';
import type { QuizAnswers } from './quiz-data';
import { hasReportedInjury } from './safety';

type Split = {prompt:string; labels:[string,string]; group:(s:Shoe)=>boolean};
const splits:Record<string,Split> = {
  weight:{prompt:'Which listed weight would you prefer?', labels:['Under 260 g','260 g or more'], group:s=>s.weightGrams<260},
  drop:{prompt:'Which heel drop are you used to?', labels:['Under 8 mm','8 mm or more'], group:s=>s.dropMM<8},
  price:{prompt:'Would you narrow the launch price?', labels:['Up to US$130','Over US$130'], group:s=>s.priceUSD<=130},
};
export type TieQuestion={prompt:string;options:{label:string;value:string;count:number}[]};
export function askOnce(tied:Shoe[],a:QuizAnswers):TieQuestion|undefined {
  if(tied.length<4 || (a.currentShoe && !a.currentShoeIssues?.some(i=>i!=='none')))return;
  let best:TieQuestion|undefined;
  let gain=0;
  for(const [key,split] of Object.entries(splits)){
    if(key==='drop' && hasReportedInjury(a))continue;
    if(key==='weight' && a.currentShoeIssues?.includes('too-heavy'))continue;
    const yes=tied.filter(split.group).length;
    const no=tied.length-yes;
    // Maximize expected eliminations for a binary split. Never invent a distinction among equal values.
    if(yes*no<=gain)continue;
    gain=yes*no;
    best={prompt:split.prompt,options:split.labels.map((label,i)=>({label,value:key+i,count:i?no:yes}))};
  }
  return best;
}
export function reflectsPreference(s:Shoe,value:string){
  return splits[value.slice(0,-1)]?.group(s)===(value.endsWith('0'));
}