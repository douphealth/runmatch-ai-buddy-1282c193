import wear from '../../cloudflare/wear/worker.js';
import { handleSubscribe } from '../../cloudflare/worker.js';
export function onRequest({request, env, waitUntil}) {
  if (new URL(request.url).pathname === '/api/subscribe') return handleSubscribe(request, env, {waitUntil});
  return wear.fetch(request, {});
}
