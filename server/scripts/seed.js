// npm run seed           creates the admin account only
// npm run seed -- --demo also adds clearly marked demo data to an EMPTY database
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { assertEnv } from '../src/config/env.js';
import { connectDb } from '../src/config/db.js';
import User from '../src/models/User.js';
import Order from '../src/models/Order.js';
import Bill from '../src/models/Bill.js';
import Payment from '../src/models/Payment.js';
import MenuItem from '../src/models/MenuItem.js';
import * as admin from '../src/modules/admin/admin.service.js';

assertEnv();
const email = (process.env.SEED_ADMIN_EMAIL || 'admin@misemate.local').toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD;
if (!password || password.length < 8) throw new Error('Set SEED_ADMIN_PASSWORD (8+ characters) in server/.env');

await connectDb();
let user = await User.findOne({ email });
if (!user) {
  user = await User.create({ name: 'Admin', email, role: 'ADMIN', passwordHash: await bcrypt.hash(password, 12) });
  console.log(`Admin created: ${email}`);
} else console.log(`Admin already exists: ${email} (password unchanged)`);

if (process.argv.includes('--demo')) {
  if ((await MenuItem.exists({})) || (await Order.exists({}))) {
    console.log('Demo data skipped: this database already has menu items or orders.');
  } else await seedDemo(user._id);
}
await mongoose.disconnect();

async function seedDemo(userId) {
  await admin.updateRestaurant({ name: 'MiseMate Demo Kitchen', description: 'Demo data', taxPercent: 5 });
  const tables = [];
  for (let n = 1; n <= 6; n += 1) tables.push(await admin.createTable({ tableNumber: n, capacity: n > 4 ? 6 : 4 }));

  const ing = {};
  // name, unit, reorder level, stock, cost per unit (₹)
  for (const [name, unit, reorderLevel, stock, cost] of [
    ['Paneer', 'kg', 2, 4, 360], ['Basmati Rice', 'kg', 5, 20, 110], ['Tomato', 'kg', 3, 6, 40],
    ['Flour', 'kg', 5, 15, 45], ['Milk', 'L', 4, 3, 60], ['Butter', 'kg', 1, 3, 520],
  ]) {
    ing[name] = await admin.createIngredient({ name, unit, reorderLevel });
    await admin.createBatch({ ingredientId: ing[name]._id, quantity: stock, purchaseCostPerUnit: cost, requestId: crypto.randomUUID(), supplier: 'Demo supplier' }, userId);
  }

  const dishes = [];
  for (const [category, name, price, recipe] of [
    ['Starters', 'Paneer Tikka', 260, { Paneer: 0.2, Butter: 0.02 }],
    ['Main Course', 'Paneer Butter Masala', 320, { Paneer: 0.18, Tomato: 0.2, Butter: 0.03 }],
    ['Main Course', 'Veg Biryani', 280, { 'Basmati Rice': 0.15, Tomato: 0.05 }],
    ['Breads', 'Butter Naan', 60, { Flour: 0.1, Butter: 0.01 }],
    ['Desserts', 'Kheer', 120, { Milk: 0.2, 'Basmati Rice': 0.03 }],
  ]) {
    const categories = await admin.listCategories();
    const cat = categories.find((c) => c.name === category) ?? await admin.createCategory({ name: category, sortOrder: categories.length });
    const dish = await admin.createMenuItem({ name, price, categoryId: String(cat._id), description: 'Demo dish' });
    await admin.createRecipe({ menuItemId: dish._id, ingredients: Object.entries(recipe).map(([n, q]) => ({ ingredientId: ing[n]._id, quantityPerItem: q })) });
    dishes.push(dish);
  }

  // 14 days of served orders. isDemo makes the UI label them.
  let count = 0;
  for (let day = 14; day >= 1; day -= 1) {
    for (let o = 0; o < 4 + (day % 3); o += 1) {
      const createdAt = new Date(Date.now() - day * 86400000);
      const items = [dishes[(day + o) % 5], dishes[3]].map((d, i) => ({ menuItemId: d._id, name: d.name, unitPrice: d.price, quantity: 1 + ((day + o + i) % 3) }));
      const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
      const total = Math.round(subtotal * 105) / 100;
      count += 1;
      const [order] = await Order.create([{ restaurantId: tables[0].restaurantId, orderNumber: `DEMO-${String(count).padStart(3, '0')}`, tableId: tables[o % 6]._id, customerName: 'Demo Guest', items, subtotal, tax: total - subtotal, total, status: 'SERVED', isDemo: true, createdAt }]);
      const bill = await Bill.create({ orderId: order._id, subtotal, tax: total - subtotal, total, paymentStatus: 'PAID', createdAt });
      await Payment.create({ billId: bill._id, amount: total, method: ['CASH', 'UPI', 'CARD'][o % 3], isDemo: true, createdAt });
    }
  }
  console.log(`Demo data added: ${dishes.length} dishes, ${count} orders.`);
}
