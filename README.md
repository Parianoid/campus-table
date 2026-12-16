# Campus Table V5

A Mumbai campus food-ordering demo for Food for Thought 2.0. [Open Campus Table](https://campus-table-beta.vercel.app). Menus, merchant participation, hours, addresses, prices, reviews, delivery operations, inventory and payments are illustrative. Use fictional names. No real payment data is needed.

## Launch

Use Node.js 24 or later. Run the following from the repository root.

```sh
npm ci
npm run dev -- --port 3100
```

Open http://localhost:3100. The default local store is SQLite under `.campus-parties/`. To isolate a walkthrough set `CAMPUS_PARTY_DIR` to a new directory before starting. Browser storage holds the draft basket, search history and older demo records.

## Dineout

Open [Dineout](http://localhost:3100/dineout) for 53 Mumbai-area listings and 425 menu entries. Start with **Platform Seven**. Use separate browser profiles for friends. All restaurant participation, offers, bookings and payments are simulated. A QR code opens a demo session and has no value at a real restaurant.

1. Use **Explore** to narrow the map or list by location, date, seating, budget and diet. Compare up to three venues. The map uses [OpenStreetMap](https://www.openstreetmap.org/copyright) tiles and needs internet access. The list works independently.
2. Open **Plan together** and invite three friends. Try vegetarian ₹400, non-vegetarian ₹700, Jain ₹500 and vegetarian ₹350. The matcher tries in-stock meal options and checks each tax-inclusive share after a qualifying offer. It considers the cheapest eligible basket and individual substitutions across promotion windows. It can miss combinations that require several simultaneous substitutions. Preferences for cuisine and neighbourhood break points ties. Travel limits, diets, personal caps, seating and arrival windows are required.
3. Rank restaurants, choose a match as host and book a table. Each booking lasts 90 minutes. Table holds last four minutes. Booking and group updates share a transaction. Guests can confirm attendance. Invitees see suggested dishes, names, travel estimates, votes and costs. Only your session receives your spending limit. Use fictional names and keep invite links private.
4. Open **Bookings** to change a reservation, show a ticket or open staff check-in. The restaurant staff workspace supports assignments, waitlists, service requests and preparation. Complete the visit to enable an anonymous review. Only publish demo feedback.
5. Open **At table** to create or join an order. Share the table QR with another profile, add a shared dish, order another round and request water. Review the bill, assign items, simulate payments and release the table. For a phone, use a reachable HTTPS host. A phone cannot reach your computer through a localhost QR.

### Dineout persistence

The PostgreSQL adapter creates its schema and state table on first use. No V4 record conversion is required. The reservation row `dineout:reservations:v1` holds seat blocks, holds, reservations, waitlists, group plans, votes and completed-visit feedback. Per-branch `dining:v1:<slug>` records hold service rounds, requests, allocations, payments and receipts. Closing a session and releasing a linked reservation are separate retryable steps. Device cookies identify diners. Group updates and table status use polling. Draft meal estimates, saved venues and recent views are local.

The bundled catalogue drives discovery and pricing. To retain an optional, immutable PostgreSQL reporting snapshot, point `DATABASE_URL` at the intended database and run `node --import tsx scripts/dining-catalogue.ts`. This creates `campus_private.dining_catalogue_v1` and inserts one content-addressed JSONB snapshot with branches, dishes, offers, floor layouts, table coordinates and upcoming slot templates. Identical snapshots are skipped. Live availability always checks the reservation ledger.

Set `DINEOUT_STAFF_PINS` on the server to a JSON object mapping each enabled restaurant slug to a distinct private string PIN. Without a configured PIN for a branch, the staff workspace is a device-scoped sandbox. With a PIN, the merchant unlock lasts one hour. Enable this for every branch used in a shared staff demonstration. These are demo permissions. Real operations would require individual staff accounts, retention controls, verified menus and venue integrations.

[Dining research](docs/dineout-research.md) · [Venue sources](docs/venue-sources.md) · [Dining photography](docs/dineout-photos.md)

## Delivery and campus walkthrough

1. Search for momos, compare different portion sizes, then add six steamed veg momos from Momo Junction. In the cart compare ₹145 + ₹20 with ₹180 − ₹50 + ₹20. Coupons replace item offers for that merchant. Campus offers assume demo eligibility.
2. Add another preparation, a configurable cola combo, butter pav bhaji at Parle Pav House, paneer at Gulmohar Lunch Club and milk from Instamart. Compare pickup sequences, delivery windows and fees. Try **Arrive together**. Check **Orders** and use **Demo kitchen** to delay or reject an outstanding merchant. The refund is a simulation.
3. Under **Meal pass**, activate Large. In **Pickup**, add a Jain Large thali, cold coffee and a sandwich without onion or garlic. Apply the credit and pick a future slot. The extras cost ₹120. Accept the ticket in **Demo kitchen**, mark the station batches ready and enter the ticket code once. Notifications appear in the open pickup session. Only collection redeems the held meal.
4. Create a party and share the invitation with two separate browser profiles. Add named meals, select diet and budget, mark each guest ready and submit as host. A local link needs a server reachable from each device. Use the HTTPS deployment for phones.
5. In **Catering**, request 160 plates including 70 Jain. Confirm the 70 and 90 split on the kitchen packing sheet.

## Runtime and data

- Next.js App Router with TypeScript. The route dispatcher joins the shop shell, discovery, pickup, party and grocery modules. Prices are integer paise. Menu rules, customization, promotions, basket quotes and routing are separate modules under `src/lib/`.
- Production requires a pooled TLS PostgreSQL URL in `DATABASE_URL` or `POSTGRES_URL`. The linked Vercel project uses Neon in production. Configure an independent database to test preview deployments. Vercel never falls back to local files.
- The database user must be allowed to create the `campus_private` schema and state table. The adapter serializes schema creation with an advisory lock and updates each JSONB record in a transaction with a row lock. Each party and each delivery session has a separate record. Pickup uses a shared capacity ledger. This is sized for a competition demo. Split the ledger and add data retention, monitoring and staff accounts before operating at scale.
- Device cookies identify anonymous sessions. New browsers start separately. The optional `PICKUP_KITCHEN_PIN` unlocks cross-device pickup handling. Without it, the kitchen works on the current device's tickets. Delivery and event controls are per-session simulations. Replacing browser data or losing the cookie can remove access to past orders.
- Earlier browser receipts and pass balances remain visible in Orders. Legacy demo passes are historical and separate from the new transactional pass. For retained legacy JSON rooms, run `node --import tsx scripts/import-parties.ts` in a trusted shell with the destination database and source directory configured.
- The route model uses sample coordinates, simulated travel speed, readiness, temperature constraints, load and wait limits. It evaluates permutations through five stops and a multi-start heuristic above that. Payouts and delivery windows are estimates.
- [Research](docs/research.md) · [Original competition brief](Swiggy_Campus_Build_Brief.md) · [Grocery label sources](docs/product-sources.md). Missing nutrition data is explicitly identified. Ingredient and allergen lists cannot guarantee dietary safety.

## Tests

Run `npm test` and `npm run check`. The latter runs ESLint, TypeScript and the production build. To run Playwright, install browsers with `npx playwright install chromium firefox`, start a local instance on port 3100, and run `npm run test:browser`. Override `CAMPUS_TEST_URL` to target another isolated local server. The tests place demo orders. Use `TEST_DATABASE_URL` only for a disposable PostgreSQL database. Browser images and traces stay outside Git.

## Credits

Derived from the MIT-licensed [AI Website Cloner starter](https://github.com/JCodesMore/ai-website-cloner-template). See [LICENSE](LICENSE). Additional [menu photography](docs/food-photography.md) and [canteen credits](public/pickup/credits.md) include licenses. The original orange banner is generated artwork. The DM Sans font is bundled via Fontsource.

Dish images are from Unsplash photo IDs 1563245372-f21724e3856d, 1562967914-608f82629710 and 1626700051175-6818013e1d4f. The thali photograph was generated for the demo.

Additional photograph credits (CC BY-SA 4.0, cropped by the layout):

- [Pav Baji](https://commons.wikimedia.org/wiki/File:Pav_Baji.jpg) by Bhavana Homecook.
- [Paneer Butter Masala](https://commons.wikimedia.org/wiki/File:Paneer_Butter_Masala.jpg) by Krishnakerala.
- [Chicken Biryani in plate](https://commons.wikimedia.org/wiki/File:Chicken_Biryani_in_plate.jpg) by Chinchu.c.

[Creative Commons Attribution-ShareAlike 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
