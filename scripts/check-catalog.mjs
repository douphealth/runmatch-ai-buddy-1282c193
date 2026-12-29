import { tsImport } from 'tsx/esm/api';
const { shoeDatabase: shoes } = await tsImport('../src/lib/shoe-database.ts', import.meta.url);
const fields = ['amazon_url','amazon_url_men','amazon_url_women','amazon_url_wide','fit','skip_if','last_reviewed'];
const missing = Object.fromEntries(fields.map(k=>[k,shoes.filter(s=>!s[k]).length]));
const invalid = shoes.filter(s=>fields.slice(0,4).some(k=>s[k] && !/^https:\/\/(?:www\.)?amazon\.com\/dp\/[A-Z0-9]{10}\/?\?tag=papalex-gutf-20$/.test(s[k])));
const stale = shoes.filter(s=>!s.last_reviewed || !(Date.parse(s.last_reviewed)>=Date.now()-180*86400000));
const duplicates = shoes.length-new Set(shoes.map(s=>s.id)).size;
console.log({shoes:shoes.length,brands:new Set(shoes.map(s=>s.brand)).size,missing,duplicates,invalid:invalid.map(s=>s.id),stale:stale.length});
if (duplicates || invalid.length || !shoes.length) process.exitCode=1;

await tsImport('./catalog/report.mts', import.meta.url);
