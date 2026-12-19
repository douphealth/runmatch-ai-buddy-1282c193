import { reminderEmail } from './emails.js';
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
    const sent=await sendEmail(this.env.BREVO_API_KEY,{email,source:'quiz_gate'},reminderEmail(),'runmatch-mileage');
    if(!sent && info.retryCount<5) throw Error('Delivery failed');
    await this.ctx.storage.deleteAll();
  }
}
