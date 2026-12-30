import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import authRoutes from './modules/auth/auth.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import customerRoutes from './modules/customer/customer.routes.js';
import waiterRoutes from './modules/waiter/waiter.routes.js';
import kitchenRoutes from './modules/kitchen/kitchen.routes.js';
import wastePlusRoutes from './modules/waste-plus/waste.routes.js';
import { notFound } from './middleware/notFound.middleware.js';
import { errorHandler } from './middleware/error.middleware.js';

const app = express();
const allowedOrigin = env.clientUrl?.replace(/\/+$/, '');

app.use(cors({
  origin: allowedOrigin,
  credentials: true
}));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => res.json({ success: true }));
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
// Integration lead: mount the other members' routers here.
app.use('/api/customer', customerRoutes);
app.use('/api/waiter', waiterRoutes);
app.use('/api/kitchen', kitchenRoutes);
app.use('/api/waste-plus', wastePlusRoutes);

app.use(notFound);
app.use(errorHandler);
export default app;
