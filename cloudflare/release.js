import { reminderEmail } from './emails.js';
import { CHECK_IN_MS, checkInEmail } from './supplement-plan.js';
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
  // Supplement Match keeps its own object per address ("plan:" names), with a limit and a cancel.
  async allowPlan(now = Date.now()) {
    const recent = ((await this.ctx.storage.get('sentAt')) || []).filter(t => now-t < 86400000);
    if (recent.length >= 3) return false;
    await this.ctx.storage.put('sentAt', [...recent, now]);
    return true;
  }
  async schedulePlan(email) {
    await this.ctx.storage.put({email, kind:'plan'});
    await this.ctx.storage.setAlarm(Date.now()+CHECK_IN_MS);
  }
  async cancelPlan() {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
  async alarm(info) {
    const email = await this.ctx.storage.get('email');
    if (!email) return;
    const plan = await this.ctx.storage.get('kind') === 'plan';
    const sent = plan
      ? await sendEmail(this.env.BREVO_API_KEY,{email,source:'supplement_match',sender:'GearUpToFit · Supplement Match'},checkInEmail(),'supplement-check-in')
      : await sendEmail(this.env.BREVO_API_KEY,{email,source:'quiz_gate'},reminderEmail(),'runmatch-mileage');
    if(!sent && info.retryCount<5) throw Error('Delivery failed');
    await this.ctx.storage.deleteAll();
  }
}
