// Synthetic cases from the Dec 23 story. No real visitors, health, brands or current shoes.
import { buildShortlist } from '../src/lib/shortlist';
import { writeFileSync, readFileSync } from 'node:fs';
import { quizSteps, type QuizAnswers } from '../src/lib/quiz-data';

const choices = (id: string) => quizSteps.find(x => x.id === id)!.options!.map(x => x.value);
const prices = ['under-100','100-150','150-200','200-plus'];
const covers = (n: number, m: number) => (m&1 && n<=100)||(m&2 && n>=100 && n<=150)||(m&4 && n>=150 && n<=200)||(m&8 && n>=200);
const noMatchBySurface:Record<string,number>={};
const stats = {noMatchBySurface,cases:0, noMatch:0, one:0, large:0, tiedTotal:0, questions:0, violations:0, duplicates:0,
  three:0, previous:0, bothMatched:0, sameFirst:0, afterChoiceTotal:0, afterChoiceLarge:0, afterChoiceOne:0};
const ids: string[] = [];
const old = process.argv[3] ? readFileSync(process.argv[3], 'utf8').split('\n') : [];
for(const terrain of choices('terrain'))
for(const paceGoal of choices('paceGoal'))
for(const weeklyMileage of [10,30,60])
for(const distance of paceGoal==='walk'?['mixed']:choices('distance'))
for(const feel of choices('feel'))
for(const footType of choices('footType'))
for(const pronation of choices('pronation'))
for(let mask=1;mask<=15;mask++) {
  const a = {terrain,paceGoal,weeklyMileage,distance,feel,footType,pronation,budget:prices.filter((_,i)=>mask&(1<<i)),injuries:[],brand:[]} as QuizAnswers;
  const list = buildShortlist(a);
  const {picks,tied} = list;
  const first = picks[0]?.scored.shoe.id || '';
  if(first && old[ids.length]) {stats.bothMatched++; if(old[ids.length]===first)stats.sameFirst++;}
  ids.push(first);
  stats.cases++;
  if(!first){stats.noMatch++; noMatchBySurface[terrain]=(noMatchBySurface[terrain]||0)+1;}
  if(tied===1)stats.one++;
  if(tied>=10)stats.large++;
  stats.tiedTotal+=tied;
  if(picks.length>=3)stats.three++;
  if(picks.some(p=>p.scored.newerVersion))stats.previous++;
  if(new Set(picks.map(p=>p.scored.shoe.id)).size!==picks.length)stats.duplicates++;
  if(picks.some(({scored:{shoe:s}})=>{
    const fast = ['speed','race'].includes(s.category);
    return !covers(s.priceUSD,mask) || (footType==='wide'&&!s.widthOptions)
      || (terrain==='trail' ? s.category!=='trail'||!s.terrain.includes('trail')
      : (terrain==='track'?!s.terrain.includes('track'):!s.terrain.includes('road')) || (terrain==='mixed'&&!s.terrain.includes('trail'))
      || (paceGoal==='race'?!fast:paceGoal==='tempo'?s.category!=='speed':fast));
  })) stats.violations++;
  // Counterfactual only. Every runner chooses the first offered preference.
  const question = list.question;
  if(question) stats.questions++;
  const after = question ? buildShortlist({...a, preference:question.options[0].value}).tied : tied;
  stats.afterChoiceTotal+=after;
  if(after>=10)stats.afterChoiceLarge++;
  if(after===1)stats.afterChoiceOne++;
}
if(stats.cases!==288000) throw Error('Quiz dimensions changed: '+stats.cases);
if(process.argv[2]) writeFileSync(process.argv[2],ids.join('\n'));
console.log(JSON.stringify(stats));