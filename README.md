# QueueLess Live

Pre-order from the campus canteen, pick a 15-minute pickup slot, and collect with a 4-letter code instead of standing in the lunch queue.

This is the product version of my [QueueLess study](https://github.com/HarshJ05/queueless): on 135,356 real orders, 38% arrived between 11:00 and 13:00, and a simulation showed that if 20% of customers pre-order, the peak wait drops from 78 s to 25 s. QueueLess Live is the app that makes pre-ordering possible.

**Live:** https://queueless-live.vercel.app · demo accounts on the sign-in page (password `demo1234`)

## What it does

| Who | What they can do |
|---|---|
| Student | Browse the menu (veg / non-veg marks, prep time), build a cart, pick a pickup slot that still has room, place the order, watch its status change live, cancel before the kitchen starts |
| Counter (vendor) | Live board of today's orders in three columns (new, preparing, ready), move orders along, reject orders, mark items sold out |
| Admin | Orders per 15-minute slot, slot fill rate, best sellers, revenue, prep time |

## How it's built

- **Next.js 16 (App Router) + TypeScript + React 19.** Pages are rendered on the server; the interactive parts (cart, slot picker, board) are client components.
- **PostgreSQL** with hand-written SQL (`postgres` driver), schema in [`db/001_init.sql`](db/001_init.sql), applied by a small migration script on every deploy.
- **Auth:** email + password (bcrypt), session in an HTTP-only signed cookie (JWT, HS256). Roles: student, vendor, admin. Every API route checks the role on the server.
- **Live updates:** Server-Sent Events (`/api/stream`). The server checks Postgres every 1.5 s and pushes only when something changed; the browser reconnects on its own.
- **No overbooking:** a slot holds 8 orders. The place is taken with one conditional update, `UPDATE slots SET booked = booked + 1 WHERE id = $1 AND booked < capacity`, inside the same transaction as the order. A `CHECK (booked <= capacity)` constraint backs it up. A test fires 20 orders at one slot at the same moment: exactly 8 succeed.
- **Prices come from the database**, never from the browser. Status changes follow fixed rules (placed → preparing → ready → collected) and the row is locked while it changes.
- **Tests:** Vitest, 13 tests (slot rules, status rules, cart validation, and the concurrent-booking test against a real Postgres).

## Run locally

```
npm install
cp .env.example .env          # set DATABASE_URL to a Postgres database
npm run db:migrate && npm run db:seed
npm run dev                   # http://localhost:3000
npm test
```

## Files

| Path | |
|---|---|
| `db/001_init.sql` | tables, constraints, indexes |
| `src/lib/booking.ts` | placing an order (the transaction) |
| `src/lib/queries.ts` | order queries and status changes |
| `src/lib/slots.ts`, `src/lib/orders.ts` | pure rules (unit-tested) |
| `src/app/api/**` | REST API routes and the live stream |
| `src/components/**` | menu and cart, order tracker, counter board |
| `scripts/` | migration and seed scripts |
