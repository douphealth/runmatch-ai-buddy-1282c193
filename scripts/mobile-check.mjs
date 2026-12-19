import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.argv[2]||'http://127.0.0.1:8895/shoe-finder/';
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
const page=await browser.newPage({viewport:{width:375,height:812},permissions:['clipboard-write','clipboard-read']});
page.setDefaultTimeout(9500);
const faults=[];
page.on('pageerror',err=>faults.push(err.message));
let payload;
await page.route('**/api/subscribe',async route=>{
  payload=route.request().postDataJSON();
  await route.fulfill({json:{success:true,emailed:true,reminderScheduled:true}});
});
const click=async text=>{await page.getByText(text,{exact:true}).first().click();await page.waitForTimeout(620)};
async function check(label){
 const width=await page.evaluate(()=>document.documentElement.scrollWidth);
 console.log(label,width);
 assert.ok(width<=375);
}
try{
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await click('Get My Match');
 await check('quiz');
 for(const item of ['Neutral Arch','Neutral','Next','10K','Road','Moderate','None','Next','Next','Under $100','Next','Get My Match'])await click(item);
 await page.getByText('Save to My Shoe Garage',{exact:true}).first().waitFor({timeout:18000});
 await check('results');
 await click('Save to My Shoe Garage');
 const dialog=page.locator('dialog[open]');
 assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth));
 await dialog.getByLabel('Shoe model').fill('Test pair');
 await dialog.getByLabel('Logged distance').fill('590');
 await dialog.getByLabel('Weekly distance').fill('25');
 await dialog.getByText('Log pair',{exact:true}).click();
 await dialog.getByText(/RED .*90%/).first().waitFor();
 await dialog.getByText('Close',{exact:true}).click();
 const email=page.getByLabel('Email address',{exact:true}).first();
 await email.fill('test@example.invalid');
 await page.getByRole('button',{name:/Email me my shortlist/i}).click();
 assert.ok(payload?.matchedSlugs.length===3&&payload.resultsUrl.startsWith('https://gearuptofit.com/shoe-finder/results/')&&!JSON.stringify(payload).includes('amazon.com'));
 await check('email');
 await click('Copy Shareable Results Link');
 assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),payload.resultsUrl);
 const pending=page.waitForEvent('download',{timeout:35000});
 await page.getByRole('button',{name:'Download PDF Report',exact:true}).click();
 const download=await pending;console.log(download.suggestedFilename());
 await download.saveAs('../mobile-check.pdf');
 await page.reload({waitUntil:'domcontentloaded'});
 await click('My Shoe Garage');
 await dialog.getByText('Test pair',{exact:true}).waitFor();
 assert.deepEqual(faults,[]);
 console.log('passed');
}catch(err){console.error((await page.locator('body').innerText()).slice(0,540),faults,err.message.slice(0,380));process.exitCode=1}
finally{await browser.close()}
