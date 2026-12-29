import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const base=process.argv[2]||'http://127.0.0.1:4179/';
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname),'Local preview only');
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
try {
 for(const width of [375,1440]){
  const context=await browser.newContext({viewport:{width,height:width===375?812:900},isMobile:width===375,hasTouch:width===375,permissions:['clipboard-write','clipboard-read']});
  const page=await context.newPage();
  const faults=[],analytics=[];
  let payload;
  page.setDefaultTimeout(7500);
  page.on('pageerror',err=>faults.push(err.message));
  await page.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(/google-analytics|googletagmanager/.test(u.hostname))analytics.push(u.hostname);
    if(u.pathname.endsWith('/api/subscribe')){
      payload=r.request().postDataJSON();
      return r.fulfill({json:{success:true,emailed:true,reminderScheduled:true}});
    }
    if(u.origin!==new URL(base).origin)return r.abort();
    return r.continue();
  });
  const click=async text=>{await page.getByText(text,{exact:true}).first().click();await page.waitForTimeout(620)};
  const check=async label=>{
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    assert.ok(wide<=1,label+' overflow '+wide);
    assert.deepEqual(faults,[]);
    console.log(width,label);
  };
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await click('Get My Match');
    await check('quiz');
    for(const text of ['Road','Everyday training','Next','No race / mixed','Not sure','Regular','Not sure','No, all good','Next','Next','$100 – $150','Next','Show my shoe'])await click(text);
    await page.locator('#top-match').waitFor({timeout:18000});
    await check('results');
    const before=page.url();
    await page.getByRole('button',{name:/Not sure/i}).first().click();
    await page.locator('fieldset button').first().click();
    await page.getByText(/of the original/).first().waitFor();
    assert.equal(page.url(),before);
    await page.getByRole('button',{name:/Edit personal fit profile/}).click();
    await page.getByLabel('Shopping market').selectOption(width===375?'US':'AU');
    await page.locator('select[name=sex]').selectOption('men');
    await page.getByLabel('Foot length').fill('270');
    await page.getByLabel('Foot width').fill('110');
    await page.getByLabel('My heel slips').check();
    await click('Apply fit profile');
    await page.getByText(/Starting point to try for this model only/).first().waitFor();
    assert.equal(page.url(),before);
    if(width===375)await click('Clear details');
    await check('tie and profile');
    await page.getByRole('region',{name:/Comparison table/}).waitFor();
    await click('Save to My Shoe Garage');
    const dialog=page.locator('dialog[open]');
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await dialog.getByLabel('Shoe model').fill('Test pair');
    await dialog.getByLabel('Logged distance').fill('590');
    await dialog.getByLabel('Weekly distance').fill('25');
    await dialog.getByLabel('Fit notes').fill('Roomy at toes');
    await dialog.getByText('Log pair',{exact:true}).click();
    await dialog.getByText('Roomy at toes',{exact:true}).waitFor();
    await dialog.getByText('Close',{exact:true}).click();
    const email=page.locator('#keep-email');
    await email.fill('test@example.invalid');
    await page.locator('#keep input[type=checkbox]').check();
    await click('Email me my result');
    await page.getByText(/Sent to test/).first().waitFor();
    assert.ok(payload.matchedSlugs.length>0&&payload.resultsUrl.startsWith('https://gearuptofit.com/shoe-finder/results/'));
    assert.doesNotMatch(JSON.stringify(payload)+atob(new URL(payload.resultsUrl).searchParams.get('d')),/injuries|knee-pain|red-flag|widthMM|Roomy at toes|heelHold/);
    if(width===1440)assert.doesNotMatch(JSON.stringify(payload), /amazon\.com|papalex-gutf-20/);
    await check('mock consented email');
    const pending=page.waitForEvent('download',{timeout:35000});
    await page.getByRole('button',{name:'Get my PDF',exact:true}).click();
    const download=await pending;
    const bytes=await readFile(await download.path());
    assert.equal(bytes.subarray(0,4).toString(),'%PDF');
    assert.doesNotMatch(bytes.toString('latin1'),/knee-pain|red-flag|widthMM|Roomy at toes/);
    await check('PDF');
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#top-match').waitFor();
    await page.waitForFunction(()=>localStorage.getItem('runmatch-garage-v1')?.includes('Roomy at toes'));
    await page.waitForTimeout(1000);
    await page.getByRole('button',{name:'My Shoe Garage',exact:true}).first().click();
    await dialog.getByText('Roomy at toes',{exact:true}).waitFor();
    await dialog.getByText('Close',{exact:true}).click();
    await check('garage persistence');
    assert.deepEqual(analytics,[]);
    assert.equal(await page.evaluate(()=>window.dataLayer?.length??0),0);
    await page.goto(base,{waitUntil:'networkidle'});
    await page.getByRole('button',{name:/Start a new quiz|Get My Match/i}).first().click();await page.waitForTimeout(600);
    for(const text of ['Road','Everyday training','Next','No race / mixed','Not sure','Regular','Not sure','Strong, new or worsening pain','See what to do'])await click(text);
    assert.equal(await page.locator('#top-match, a[href*="amazon.com"],#keep').count(),0);
    assert.doesNotMatch(page.url(),/red-flag/);
    assert.match(await page.locator('body').innerText(),/doctor|clinician|physiotherapist|medical/i);
    await check('stop gate');
  }catch(e){console.error('open dialogs',await page.locator('dialog[open]').count(),(await page.locator('dialog[open]').allInnerTexts()).join('').slice(-290)); console.error((await page.locator('body').innerText()).slice(0,640),faults);throw e}
  finally{await context.close()}
 }
}finally{await browser.close()}