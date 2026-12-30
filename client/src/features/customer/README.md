# Customer module (Member 1)

## Turn it on (once)
The module needs small edits in two shared files. Nothing shared is changed until you run this from the `misemate` folder:

    node server/src/modules/customer/integrate.mjs --check    (preview)
    node server/src/modules/customer/integrate.mjs            (apply)
    node server/src/modules/customer/integrate.mjs --undo     (revert)

- `server/src/app.js`: imports and mounts the router at `/api/customer`.
- `client/src/app/routes.jsx`: adds the customer pages and replaces the `/` redirect to `/admin`.
  Staff still use `/login` and `/admin`.

## Run (Windows, two VS Code terminals)
1. `cd server` then `npm install`, `npm run dev`
2. `cd client` then `npm install`, `npm run dev`
3. Customer site: http://localhost:5173  |  Admin: http://localhost:5173/login

`server/.env` needs PORT, MONGO_URI, JWT_SECRET, CLIENT_URL (and SEED_ADMIN_* for `npm run seed`).
MongoDB must be a replica set (Atlas is).

## API (all public, envelope `{ success, message, data }`)
| Method | Path | Notes |
|---|---|---|
| GET | /api/customer/restaurant | name, description, logo, heroImage, address, phone, openingHours, email, mapLink, taxPercent |
| GET | /api/customer/menu | `{ categories, items, popular }`; items: id, name, slug, description, price, image, isAvailable, dietaryLabels, categoryId, categoryName, categorySlug |
| GET | /api/customer/menu/:id | one item; 404 if removed |
| GET | /api/customer/tables?qr= | `[{ id, tableNumber, capacity }]`, AVAILABLE and OCCUPIED only |
| POST | /api/customer/orders | `{ customerName, customerPhone, tableId or qrToken, requestId, items:[{ menuItemId, quantity, notes }], expectedTotal? }` returns the order and `trackingToken` |
| GET | /api/customer/orders/:trackingToken | status, items and totals; no name or phone |

## Contract for Waiter and Kitchen
- New orders: `status: PLACED`, `source: WEBSITE`; socket event `order:created` `{ id, orderNumber }` to ADMIN and WAITER.
- Customers see whatever `Order.status` holds: PLACED, ACCEPTED, PREPARING, READY, SERVED, CANCELLED (polled every 8 s).
- Ordering does not deduct stock or change table status. Waiter owns both (stock at ACCEPTED, see root README).

## Admin data the site uses
- Removed dishes and hidden categories disappear; unavailable dishes cannot be ordered. Open pages refresh within about 20 s.
- Images are Admin's image URLs.
- There is no "featured" or "offer" field, so type these into a dish's dietary labels box:
  `Featured` or `Chef's Special` (home page), `Special`, `Offer` or `Today's Special` (Offers page).
  These are highlights only; no discount is calculated.
- Tables: add them in Admin > Settings. QR links are `/menu?table=<qrToken>`; the Admin screen does not show the token yet (it is in the `tables` collection).

## Test by hand
1. In Admin, set restaurant details and tax, add a table, a category and a dish.
2. Open `/menu`: the dish is there. Change its price or availability in Admin and watch it update.
3. Add to cart, reload (cart stays), check out, then confirm the order in Admin > Orders.
4. Waiter and Kitchen are not built yet. To see tracking move, edit the order's `status` in Atlas Data Explorer.

## Automated test
In `server/`, with a throwaway database whose name ends in `_test` (it is wiped):

    PowerShell:  $env:TEST_MONGO_URI="<uri ending in /misemate_test>"; node --test src/modules/customer/customer.integration.js

## Added later
Reviews, social links, discount offers, ready alerts, auto sold out and money saved: see `RUN_AND_TEST.md` in the project root.

## My orders, reorder and recommendations (guest, per browser)
- `/my-orders` lists orders placed from this browser, using their secret tracking tokens.
- Reorder fills the cart from the current menu; checkout creates a new order.
- Recommendations are simple rules (past dishes, categories, diet labels, bestsellers), not AI.
- Accounts and loyalty points are not built: they need backend changes and approval.
