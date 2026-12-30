# MiseMate: run it and check the six features

## 1. Set up (once)
1. Unzip, and open the `mismate` folder in VS Code.
2. Copy your old `server/.env` into `mismate/server/`. (`server/.env.example` lists the names.)
3. For safe testing, point `MONGO_URI` at a new database name, for example `.../mismate_demo?...`.
   It must be a replica set; MongoDB Atlas already is.
4. In a terminal, in `mismate`:

       npm run setup
       npm run seed

   `seed` creates the admin login (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from `.env`).
   Demo dishes, tables and stock are added only if the database is empty.

## 2. Run (two terminals)

    npm run server
    npm run client

Or on Windows, double-click `start-windows.bat` (it installs, then opens both; run `npm run seed` once yourself).

Open these tabs. The admin login works for all staff screens.

| Screen   | Address |
|----------|---------|
| Customer | http://localhost:5173 |
| Login    | http://localhost:5173/login |
| Admin    | http://localhost:5173/admin |
| Waiter   | http://localhost:5173/waiter |
| Kitchen  | http://localhost:5173/kitchen |

## 3. Check the features (in this order)

### A. Social links
Admin > Settings > Restaurant: paste an `https://` link into Instagram (and others), Save.
Customer home page, near the bottom: **Follow us** shows a button per link. Empty links are hidden.

### B. Special offers
Admin > Menu > Edit **Kheer**: "Offer: % off" = 25, Save. The last day is optional.
Customer home and Offers pages: ₹120 struck through, ₹90, "25% off" (allow up to 20 seconds).

### C. Order ready notification
1. Customer: add 2 Kheer, check out, choose a table, place the order, then **Track order**.
2. Click **Alert me when my food is ready**, and allow notifications if asked.
3. Waiter > Orders: **Send to kitchen**.
4. Kitchen: **Start preparing**, then **Mark ready**.

Within about 8 seconds the customer gets a banner and a chime (plus a browser notification if allowed).
An open Waiter tab also pops up "order is ready" (click once on that tab first so it can play sound).

### D. Money saved after bill
1. Waiter > Orders: **Mark served**.
2. Waiter > Billing: Discount 10, **Generate bill**, then **CASH** and confirm.

With 5% tax: total ₹170.10, saved ₹78.00 (₹60 offer + ₹18 discount).
It shows on the waiter's bill and payment popup, the customer's tracking page and My orders,
and the downloaded PDF. "Saved" is the amount before tax.

### E. Reviews
On the customer's tracking page for that served order: pick stars, write a comment, **Submit review**.
The home page shows it under **Guest reviews** (allow up to 30 seconds).
Admin > Reviews can hide or show it. Only served orders can be reviewed, once each.

### F. Auto sold out
1. Admin > Inventory > **Milk** > Adjust: enter minus the full current stock (for example -2.6), with a reason.
2. Customer menu: Kheer shows **Sold out**. Waiter's new-order list drops it. Admin > Menu shows "Sold out (no stock)".
3. Restock Milk: Kheer returns by itself.

## Good to know
- Auto sold out works only for dishes that have a recipe. Expired stock does not count.
- Stock is deducted when the waiter sends the order to the kitchen. Two unsent orders can want the
  same last portion; the second one is then refused at "Send to kitchen".
- Alerts need the site open in a tab. There are no push messages after it is closed, and a phone
  opening the site over plain `http://<your-ip>` gets the banner but not the browser notification.
- A phone also needs `VITE_API_URL` and `CLIENT_URL` set to your computer's IP instead of localhost.

## The new look
Run it exactly as above. Then open the home page and scroll slowly through the five scenes.
The staff screens have their own colours: Admin cream and tomato, Waiter basil green, Kitchen dark with saffron.

- **Story words and layer names:** `client/src/features/customer/story/story.js`. Make sure they match your food.
- **Real photo:** save it as `client/public/story/dish.jpg` and refresh. No code change is needed.
  A top-down photo with the bowl centred looks best. Without that file, the Admin "Hero image URL" or a
  dish's image link is used, and the drawing only if there is no photo at all.
  With a photo, the pot no longer splits into layers; the labels appear around it.
- **Fonts** (Instrument Serif and Inter) load from Google Fonts, so they need internet.
- The Admin "Hero image URL" appears at the top of the home page and under **About us**.
