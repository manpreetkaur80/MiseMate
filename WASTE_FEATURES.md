# Waste management add-on

## Read this before the first start
When the server starts, **every batch that is already past its expiry date is recorded as waste (reason EXPIRED)
and removed from stock**, including old ones. There is no undo button.

- Those entries are dated today, so the first period's waste cost and "loss to expiry" will look high,
  and "waste reduction" will be skewed for two periods.
- To check your expiry dates first, add `WASTE_AUTO_EXPIRE=false` to `server/.env`. Expired batches then
  appear under **Expiry alerts**, and are recorded only when you press **Record expired stock**.
- Try it on a copy of your database first (a new database name in `MONGO_URI`).

## Run (Windows)
1. Unzip `mismate_with_waste_features.zip` into a new folder.
2. Copy your own `server\.env` into `mismate\server\`. It is not in the zips. No new setting is required.
3. In a terminal in `mismate`:

       npm run setup
       npm run seed      (only for a new, empty database)

4. Double-click `start-windows.bat`, or run `npm run server` and `npm run client` in two terminals.

No new packages were added. The database must be a replica set (MongoDB Atlas already is).

| Screen | Address |
|---|---|
| Admin: Waste & purchasing | http://localhost:5173/admin/waste-plus |
| Kitchen: Report waste | http://localhost:5173/kitchen/report |
| Waiter: Waste | http://localhost:5173/waiter/waste |

## Check by hand
1. **Expiry:** Admin > Inventory: add one batch with yesterday's expiry date and one with tomorrow's.
   On Waste & purchasing, the second shows "Within 2 days". Press **Record expired stock**; the first appears
   once in the Waste tracker and leaves stock. (If the hourly run got there first, the button records 0.)
2. **Reports:** send one from Kitchen > Report waste and one from Waiter > Waste. Both appear under Staff reports.
   Stock does not change.
3. **Purchases:** change "Buy for" and "safety buffer", then **Download CSV**.
4. **Donation:** try "Donated" without a partner name or tick. It is refused.

## Automated tests
    cd server
    npm test

Without `TEST_MONGO_URI`, only the calculation tests run and the database tests are skipped.
For the database tests use a **throwaway** database whose name ends in `_test`. **It is erased.** (PowerShell)

    $env:TEST_MONGO_URI="mongodb+srv://USER:PASSWORD@CLUSTER/misemate_test"
    node --test test/admin.test.js
    node --test src/modules/waste-plus/waste.integration.js
    node --test src/modules/kitchen/kitchen.integration.js
    node --test src/modules/customer/customer.integration.js

Run them one at a time, because they share the database. CSV safety test:

    cd client
    node --test src/features/waste-plus/csv.test.js

## How the numbers are worked out
- **Waste cost:** the waste tracker's recorded costs in the period. "Previous" is the same length just before it.
- **Waste share:** waste cost ÷ value of stock used by orders or wasted. **Utilization** is the rest.
  Both show a dash until orders have used stock that has a purchase price.
- **Waste reduction:** (previous − current) ÷ previous. Negative means waste went up.
- **Demand:** SERVED orders of the last 28 full days (not before your first sale). Same-weekday average if there
  are at least 2 such weekdays, otherwise the daily average.
- **Quantity to buy:** unmet demand, plus what is needed to still hold the larger of the reorder level or the
  safety buffer afterwards. Buffer = that percentage of the period's expected use. Stock is used earliest
  expiry first. With fewer than 3 days of sales, only reorder levels are restored.

## Limits
- "Buy for 1 day" means today, and counts a full day's demand even late in the day, so it can overbuy a little.
- Holidays, events and trends are not modelled. Dishes removed from the menu are not counted.
- Staff reports and the donation log are information only. They do not change stock and are **not** part of the
  waste cost figures. Remove stock in the Waste tracker.
- Report cost is estimated only for dishes measured in portions, from the recipe and latest purchase prices.
  It is shown to the Admin only.
- Reports and log entries cannot be edited or deleted. Admin lists show the latest 500, staff the latest 20.
- A new staff report does not pop up live on the Admin page; reload the page to see it.
- Automatic recording runs only while the server is running.
- The food safety tick is the staff member's own statement. Follow your local food donation rules.

## What was tested, and what was not
Tested on Linux with a local MongoDB 8.0 replica set and Chromium: the new calculation, API, role and expiry
tests; your existing admin, kitchen and customer tests; the client build; and the new screens at desktop and
phone widths.

**Not tested:** Windows, MongoDB Atlas, your own data, Firefox or Safari, a physical phone, opening the CSV in
Excel, waiting a real hour for the timed run, and two server copies running at once.

## Files added
Server, in `server/src/modules/waste-plus/`:
`calc.js`, `calc.test.js`, `models.js` (two new collections), `validation.js`, `expiry.service.js`,
`expiry.job.js`, `waste.service.js`, `waste.routes.js`, `waste.integration.js`

Client, in `client/src/features/waste-plus/`:
`WastePurchasingPage.jsx`, `StaffWasteReport.jsx`, `wasteService.js`, `useRequestKey.js`, `csv.js`,
`csv.test.js`, `waste-plus.css`

Also this file, `WASTE_FEATURES.md`.

## Existing files edited (a few lines each)
| File | Change |
|---|---|
| `server/src/app.js` | register the new routes |
| `server/src/server.js` | start the expiry job |
| `client/src/features/admin/adminRoutes.jsx` | route |
| `client/src/features/admin/components/AdminLayout.jsx` | menu link |
| `client/src/features/kitchen/kitchenRoutes.jsx` | route |
| `client/src/features/kitchen/components/KitchenSidebar.jsx` | menu link |
| `client/src/features/kitchen/components/KitchenLayout.jsx` | page title |
| `client/src/features/waiter/waiterRoutes.jsx` | route |
| `client/src/features/waiter/components/WaiterLayout.jsx` | menu link |
