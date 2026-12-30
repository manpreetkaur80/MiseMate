import { api } from '../../../services/api.js';
import { downloadReceipt } from '../../../shared/utils/receipt.js';

export async function downloadBill(bill) {
  // The receipt still downloads if restaurant details cannot be loaded.
  const restaurant = await api.get('/customer/restaurant').catch(() => ({}));
  downloadReceipt({ restaurant, bill });
}
