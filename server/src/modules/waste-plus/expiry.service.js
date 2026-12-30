// Records expired stock in the existing waste tracker. The waste service does the stock change.
import InventoryBatch from '../../models/InventoryBatch.js';
import WasteRecord from '../../models/WasteRecord.js';
import { createWaste } from '../admin/admin.service.js';
import { round } from '../../shared/services/inventoryEngine.service.js';
import { dayKey, startOfDay } from '../../shared/utils/dates.js';

let running = null;

async function run(userId) {
  const expired = { quantityRemaining: { $gt: 0 }, expiryDate: { $lt: startOfDay(dayKey()) } };
  const ids = await InventoryBatch.find(expired).distinct('_id');
  let recorded = 0;
  let failed = 0;
  for (const id of ids) {
    try {
      const batch = await InventoryBatch.findOne({ _id: id, ...expired }).lean();
      if (!batch || round(batch.quantityRemaining) <= 0) continue;
      // The id is unique per batch, so a repeated or parallel run cannot record it twice.
      // The count only grows if stock is later put back into an already expired batch.
      const earlier = await WasteRecord.countDocuments({ batchId: id, requestId: { $regex: `^auto-expired:${id}:` } });
      await createWaste({
        ingredientId: String(batch.ingredientId), batchId: String(id), quantity: round(batch.quantityRemaining),
        reason: 'EXPIRED', note: `Recorded automatically. Expired after ${dayKey(batch.expiryDate)}.`,
        requestId: `auto-expired:${id}:${earlier}`,
      }, userId);
      recorded += 1;
    } catch (err) {
      failed += 1;
      console.error(`Could not record expired batch ${id}: ${err.message}`);
    }
  }
  return { recorded, failed };
}

/** Calls made while a run is in progress share its result. */
export function recordExpired(userId) {
  running ??= run(userId).finally(() => { running = null; });
  return running;
}
