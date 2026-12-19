import {DurableObject} from 'cloudflare:workers';
import worker,{sendEmail} from './worker.js';
export default worker;

// One pending reminder per address. Re-submitting restarts the mileage estimate.
export class MileageReminder extends DurableObject {
  async schedule(email,weekly) {
    const due = Date.now()+Math.ceil(500/weekly*7)*86400000;
    await this.ctx.storage.put('email', email);
    await this.ctx.storage.setAlarm(due);
  }
  async alarm(info) {
    const email = await this.ctx.storage.get('email');
    if (!email) return;
    const url='https://gearuptofit.com/shoe-finder/wear/';
    const text='Your training estimate puts a new pair near 500 km. Check your actual mileage, grip and heel stability before deciding whether to replace it.';
    const sent=await sendEmail(this.env.BREVO_API_KEY,{email,source:'quiz_gate'},{
      subject:'How is your pair holding up?',
      text:text+' '+url+' This is your one-time RunMatch reminder.',
      html:'<div style="font:16px/1.6 Arial;color:#102637;max-width:520px;margin:auto;padding:28px"><strong>RUNMATCH / GEARUPTOFIT</strong><h1>Time for a shoe check</h1><p>'+text+'</p><a style="color:#00645c" href="'+url+'">Check remaining mileage</a><p>This is your one-time RunMatch reminder.</p></div>'
    },'runmatch-mileage');
    if(!sent && info.retryCount<5) throw Error('Delivery failed');
    await this.ctx.storage.deleteAll();
  }
}
