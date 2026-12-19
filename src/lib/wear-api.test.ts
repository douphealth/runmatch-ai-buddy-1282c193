import { listingPhoto } from '../../cloudflare/wear/images.js';
import { expect, test } from 'vitest';
import worker from '../../cloudflare/worker.js';
import catalog from '../../cloudflare/wear/catalog.json';

async function run(input: object, mode='json') {
  const request = new Request('https://gearuptofit.com/shoe-finder/api/check', {
    method:'POST', body:JSON.stringify({OUTPUT_MODE:mode,...input})
  });
  const result = await worker.fetch(request,{});
  expect(result.status).toBe(200);
  return mode === 'chat' ? result.text() : result.json();
}
const log = (distance: number,extra={}) => ({shoes:[{model:'Example', logged_distance:distance,...extra}]});
test.each([[454.99,'GREEN'],[455,'AMBER'],[584.99,'AMBER'],[585,'RED']])('tier at %s',async (distance,tier)=>{
  const data = await run({USER_TELEMETRY_JSON:log(distance)});
  expect(data.status_tier).toBe(tier);
  expect(data.recommended_skus).toHaveLength(tier === 'GREEN'?0:3);
});
test('pain overrides buying, even when requested', async()=>{
  const data = await run({...log(600),clinical_symptoms:true,preferences:{want_picks:true}});
  expect(data.clinical_note).toMatch(/clinician/);
  expect(data.recommended_skus).toEqual([]);
  expect((await run(log(20,{wear_linked_discomfort:true}))).status_tier).toBe('RED');
});
test('restrict to supplied feed and budget', async()=>{
  const item = {...catalog.find(s=>s.category==='daily'),verified:true};
  const input = {...log(600), AFFILIATE_CATALOG_JSON:[item,{...item,sku:'other',affiliate_url:'javascript:alert(1)'}]};
  expect((await run(input)).recommended_skus.map((s:{sku:string})=>s.sku)).toEqual([item.sku]);
  expect((await run({...input,preferences:{budget_max:0}})).recommended_skus).toEqual([]);
  expect(await run({...input,AFFILIATE_CATALOG_JSON:[]},'chat')).toContain('gearuptofit.com/shoe-finder/');
});
test('estimated distance and partial rotation',async()=>{
  expect((await run({})).questions.length).toBeLessThanOrEqual(3);
  const data=await run({current_date:'2026-12-19',weekly_distance:40,shoes:[{purchase_date:'2026-12-12'},{logged_distance:15,weekly_distance:10}]});
  expect(data.shoes[0].distance_estimated).toBe(true);
  expect(data.shoes[0].logged.value).toBe(30);
});

test('built-in images match the merchant identifier and fail closed on changed links',()=>{
  for (const shoe of catalog) {
    expect(listingPhoto(shoe)).toMatch(/^https:\/\/m\.media-amazon\.com\/images\/I\//);
    expect(listingPhoto({...shoe,affiliate_url:'https://example.com/'})).toBeNull();
  }
});
