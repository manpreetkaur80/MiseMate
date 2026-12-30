import { badRequest } from '../../shared/utils/http.js';
import { ORDER_STATUS as S } from '../../shared/constants/orderStatus.js';

/** Statuses a ticket can have once the waiter has sent it to the kitchen. */
export const TICKET_STATUSES = [S.ACCEPTED, S.PREPARING, S.READY, S.SERVED];
/** The only statuses the kitchen may set. */
export const KITCHEN_TARGETS = [S.PREPARING, S.READY];

export const orderId = (value) => {
  if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) throw badRequest('Invalid order id');
  return value;
};

export const ticketFilter = (status) => {
  if (status !== undefined && !TICKET_STATUSES.includes(status)) {
    throw badRequest(`status must be one of ${TICKET_STATUSES.join(', ')}`);
  }
  return status;
};

/** Only `status` is read, so a request cannot change prices, payment or anything else. */
export const statusBody = ({ status }) => {
  if (!KITCHEN_TARGETS.includes(status)) throw badRequest('Kitchen can only set PREPARING or READY');
  return { status };
};
