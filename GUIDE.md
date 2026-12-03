# QueueLess Live: explained simply

Read this before an interview. Each part says what it does and why, in plain words.

## The idea in one breath
At 1 pm everyone queues at the canteen. My QueueLess study of 135k real orders showed that if just 20% of people pre-order, the average rush wait falls from 78 s to 25 s. So I built the app that lets them pre-order: choose food, choose a 15-minute pickup slot, collect with a code.

## The three screens
1. **Menu (students):** add items, pick a slot, place the order. Each slot shows how many places are left.
2. **Order ticket (students):** big 4-letter pickup code and a progress line (placed → preparing → ready → collected) that updates by itself.
3. **Counter board (vendor):** today's orders in three columns. Clicking "Start", "Mark ready" and "Collected" moves them along, and the student's screen updates within about 2 seconds.
Plus **Insights (admin):** charts of the busiest slots and best sellers.

## How a request flows
Browser → Next.js API route (for example `POST /api/orders`) → checks who you are from the cookie → checks the input with Zod → runs SQL on Postgres → returns JSON → the page updates.

## Questions you'll be asked

**"How do you stop two people booking the last place in a slot?"**
Each slot row has `capacity` (8) and `booked`. To book, I run one statement:
`UPDATE slots SET booked = booked + 1 WHERE id = ? AND booked < capacity`.
Postgres locks that row while it updates. If two requests arrive together, the second waits, then sees booked is already 8, so it updates 0 rows and I tell that user the slot is full. It's inside a transaction with the order insert, so if anything fails, nothing is saved. A database CHECK rule (booked can never exceed capacity) is a second safety net. My test sends 20 bookings at once: exactly 8 succeed.

**"Why not just check `if booked < 8` in JavaScript and then insert?"**
Two requests could both read 7 at the same moment, both pass the check, and both insert, giving 9. That's a race condition. Doing the check inside the UPDATE makes check-and-book a single step.

**"How do live updates work?"**
Server-Sent Events: the browser opens one long HTTP connection to `/api/stream`. The server checks the database every 1.5 s and sends a message only when something changed. If the connection drops (Vercel closes functions after a while), the browser reconnects automatically. I chose SSE over WebSockets because updates only go one way (server → browser) and SSE works on Vercel's serverless functions without a separate server.

**"How does login work?"**
Passwords are hashed with bcrypt (never stored as plain text). After login the server puts a signed token (JWT) in an HTTP-only cookie, so JavaScript in the page can't read it. Every API route reads the cookie and checks the role (student, vendor, admin) before doing anything.

**"Could a user change the price?"**
No. The browser sends only item IDs and quantities. The server looks up prices in the database.

**"What's in the database?"**
Five tables: users, menu_items, slots, orders, order_items. An order belongs to one user and one slot; order_items lists what's in it. Indexes on (user, date) and (status, updated time) keep the common queries fast.

**"What would you add next?"**
Online payment (Razorpay), push notification when the order is ready, a printer ticket for the kitchen, and per-item stock counts.

## Honest notes
- The Insights page uses seeded demo orders for the past 7 days, shaped like a real lunch rush, plus any real orders placed in the app.
- Payment is "pay at the counter"; there's no payment gateway.
