// Runs at server start and every hour. Set WASTE_AUTO_EXPIRE=false in .env to turn it off.
import { recordExpired } from './expiry.service.js';

export function startExpiryJob(every = 60 * 60 * 1000) {
  if (String(process.env.WASTE_AUTO_EXPIRE).trim().toLowerCase() === 'false') return null;
  const tick = () => recordExpired()
    .then(({ recorded }) => { if (recorded) console.log(`Recorded ${recorded} expired batch(es) as waste`); })
    .catch((err) => console.error(`Expiry job failed: ${err.message}`));
  tick();
  return setInterval(tick, every).unref();
}
