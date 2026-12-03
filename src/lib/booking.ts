import { sql } from "./db";
import { HttpError } from "./auth";
import { SLOT_CAPACITY, isBookable } from "./slots";
import { CartLine, normaliseCart, pickupCode, totalPaise } from "./orders";

/**
 * Place an order in a pickup slot, in one transaction.
 *
 * The slot place is taken with a conditional UPDATE:
 *   UPDATE slots SET booked = booked + 1 WHERE id = $1 AND booked < capacity
 * Postgres locks the slot row while it updates. If two students race for the last place,
 * the second UPDATE waits, then re-checks booked < capacity, matches zero rows, and that
 * student is told the slot is full. A CHECK constraint (booked <= capacity) backs this up.
 */
export async function placeOrder(userId: string, slotStartIso: string, cart: CartLine[], note?: string, now = new Date()) {
  let lines: CartLine[];
  try { lines = normaliseCart(cart); } catch (e) { throw new HttpError(400, (e as Error).message); }
  const startsAt = new Date(slotStartIso);
  if (Number.isNaN(startsAt.getTime()) || !isBookable(startsAt, now)) throw new HttpError(400, "That pickup slot is no longer available.");

  const ids = lines.map((l) => l.menuItemId);
  const items = await sql<{ id: string; pricePaise: number }[]>`
    SELECT id, price_paise FROM menu_items WHERE id = ANY(${ids}::uuid[]) AND available`;
  const priceOf = new Map(items.map((i) => [i.id, i.pricePaise]));
  let total: number;
  try { total = totalPaise(lines, priceOf); } catch (e) { throw new HttpError(400, (e as Error).message); }

  return sql.begin(async (tx) => {
    const [slot] = await tx<{ id: string }[]>`
      INSERT INTO slots (starts_at, capacity) VALUES (${startsAt}, ${SLOT_CAPACITY})
      ON CONFLICT (starts_at) DO UPDATE SET starts_at = EXCLUDED.starts_at
      RETURNING id`;
    const took = await tx`UPDATE slots SET booked = booked + 1 WHERE id = ${slot.id} AND booked < capacity`;
    if (took.count === 0) throw new HttpError(409, "Sorry, that slot just filled up. Please pick another time.");

    let code = pickupCode();
    for (let i = 0; i < 10 && (await tx`SELECT 1 FROM orders WHERE code = ${code}`).length; i++) code = pickupCode();

    const [order] = await tx<{ id: string; code: string }[]>`
      INSERT INTO orders (code, user_id, slot_id, total_paise, note)
      VALUES (${code}, ${userId}, ${slot.id}, ${total}, ${note?.trim() || null})
      RETURNING id, code`;
    for (const l of lines) {
      await tx`INSERT INTO order_items (order_id, menu_item_id, qty, price_paise)
               VALUES (${order.id}, ${l.menuItemId}, ${l.qty}, ${priceOf.get(l.menuItemId)!})`;
    }
    return order;
  });
}
