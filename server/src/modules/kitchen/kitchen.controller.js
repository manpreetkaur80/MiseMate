// Express 5 passes errors from async handlers to the shared error middleware.
import * as service from './kitchen.service.js';
import * as v from './kitchen.validation.js';
import { ok } from '../../shared/utils/http.js';

export const dashboard = async (req, res) => ok(res, await service.getDashboard());

export const orders = async (req, res) => ok(res, await service.listOrders(v.ticketFilter(req.query.status)));

export const setStatus = async (req, res) => {
  const { ticket, changed } = await service.updateStatus(v.orderId(req.params.id), req.body.status);
  ok(res, ticket, changed ? 'Order status updated successfully' : `Order is already ${ticket.status}`);
};
