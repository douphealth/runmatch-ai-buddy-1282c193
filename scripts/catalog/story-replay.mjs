// Use the original interactive's frozen roster and scoring code. Never use live catalog rows here.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const story=readFileSync('public/stories/59-running-shoes/index.html','utf8');
const body=story.slice(story.indexOf('var SHOES='),story.indexOf('var QS='));
const {ask,P}=runInNewContext(body+'\n;({ask,P})',{}, {timeout:1000});
let cases=0,one=0,large=0,total=0;
for(const terrain of ['road','trail','track','mixed'])
for(const paceGoal of ['walk','easy','moderate','tempo','race'])
for(const weeklyMileage of [10,30,60])
for(const distance of paceGoal==='walk'?['mixed']:['mixed','5k','10k','half-marathon','marathon','ultra'])
for(const feel of ['soft','balanced','firm','unsure'])
for(const footType of ['neutral','wide','flat','high-arch'])
for(const pronation of ['unsure','neutral','overpronation','underpronation'])
for(let mask=1;mask<=15;mask++){
 const {tied}=ask({terrain,paceGoal,weeklyMileage,distance,feel,footType,pronation,budget:P.filter((_,i)=>mask&(1<<i))});
 cases++;total+=tied.length;
 if(tied.length===1)one++;
 if(tied.length>=10)large++;
}
const example=ask({terrain:'road',paceGoal:'moderate',weeklyMileage:30,distance:'mixed',feel:'unsure',footType:'neutral',pronation:'unsure',budget:P});
console.log({cases,one,large,total,example:example.tied.length,identical:example.tied.filter(s=>example.sc.get(s)===example.top).length});