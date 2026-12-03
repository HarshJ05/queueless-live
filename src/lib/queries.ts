import { sql } from "./db";
import { HttpError } from "./auth";
import { canMove, Status } from "./orders";
import { bookableSlotStarts, istMidnight } from "./slots";

export type OrderView = {
  id: string; code: string; status: Status; totalPaise: number; note: string | null;
  slotStart: string; createdAt: string; updatedAt: string; customer: string;
  preparingAt: string | null; readyAt: string | null; collectedAt: string | null;
  items: { name: string; qty: number; veg: boolean }[];
};

const ORDER_SELECT = sql`
  SELECT o.id, o.code, o.status, o.total_paise, o.note, s.starts_at AS slot_start, o.created_at, o.updated_at,
         o.preparing_at, o.ready_at, o.collected_at, u.name AS customer,
         COALESCE(json_agg(json_build_object('name', m.name, 'qty', oi.qty, 'veg', m.veg) ORDER BY m.sort_order)
                  FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
  FROM orders o
  JOIN slots s ON s.id = o.slot_id
  JOIN users u ON u.id = o.user_id
  LEFT JOIN order_items oi ON oi.order_id = o.id
  LEFT JOIN menu_items m ON m.id = oi.menu_item_id`;

export async function getOrder(id: string): Promise<OrderView | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await sql<OrderView[]>`${ORDER_SELECT} WHERE o.id = ${id} GROUP BY o.id, s.starts_at, u.name`;
  return rows[0] ?? null;
}

export async function getOrderOwner(id: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [r] = await sql<{ userId: string }[]>`SELECT user_id FROM orders WHERE id = ${id}`;
  return r?.userId ?? null;
}

export async function myOrders(userId: string): Promise<OrderView[]> {
  return sql<OrderView[]>`${ORDER_SELECT} WHERE o.user_id = ${userId} AND NOT o.is_demo
    GROUP BY o.id, s.starts_at, u.name ORDER BY o.created_at DESC LIMIT 30`;
}

/** Today's real orders for the vendor board, by pickup time. */
export async function boardOrders(now = new Date()): Promise<OrderView[]> {
  const from = istMidnight(now);
  const to = new Date(from.getTime() + 86_400_000);
  return sql<OrderView[]>`${ORDER_SELECT}
    WHERE NOT o.is_demo AND s.starts_at >= ${from} AND s.starts_at < ${to}
    GROUP BY o.id, s.starts_at, u.name ORDER BY s.starts_at, o.created_at`;
}

/** A cheap fingerprint of the board, so the live stream only sends when something changed. */
export async function boardVersion(now = new Date()): Promise<string> {
  const from = istMidnight(now);
  const [r] = await sql<{ v: string }[]>`
    SELECT count(*) || ':' || COALESCE(max(o.updated_at)::text, '') AS v
    FROM orders o JOIN slots s ON s.id = o.slot_id
    WHERE NOT o.is_demo AND s.starts_at >= ${from} AND s.starts_at < ${new Date(from.getTime() + 86_400_000)}`;
  return r.v;
}

export async function slotAvailability(now = new Date()) {
  const starts = bookableSlotStarts(now);
  if (!starts.length) return [];
  const rows = await sql<{ startsAt: Date; capacity: number; booked: number }[]>`
    SELECT starts_at, capacity, booked FROM slots WHERE starts_at = ANY(${starts.map((d) => d.toISOString())}::timestamptz[])`;
  const byTime = new Map(rows.map((r) => [new Date(r.startsAt).getTime(), r]));
  return starts.map((s) => {
    const r = byTime.get(s.getTime());
    return { startsAt: s.toISOString(), capacity: r?.capacity ?? 8, booked: r?.booked ?? 0 };
  });
}

/** Move an order to a new status. Locks the row so two clicks can't both succeed. */
export async function moveOrder(id: string, to: Status, actor: { id: string; role: string }) {
  return sql.begin(async (tx) => {
    const [o] = await tx<{ status: Status; userId: string; slotId: string }[]>`
      SELECT status, user_id, slot_id FROM orders WHERE id = ${id} FOR UPDATE`;
    if (!o) throw new HttpError(404, "Order not found.");
    const isStaff = actor.role === "VENDOR" || actor.role === "ADMIN";
    const ownCancel = o.userId === actor.id && to === "CANCELLED" && o.status === "PLACED";
    if (!isStaff && !ownCancel) throw new HttpError(403, "You can only cancel your own order before the kitchen starts it.");
    if (!canMove(o.status, to)) throw new HttpError(409, `Can't change an order from ${o.status.toLowerCase()} to ${to.toLowerCase()}.`);
    await tx`UPDATE orders SET status = ${to}, updated_at = now(),
               preparing_at = CASE WHEN ${to} = 'PREPARING' THEN now() ELSE preparing_at END,
               ready_at     = CASE WHEN ${to} = 'READY'     THEN now() ELSE ready_at END,
               collected_at = CASE WHEN ${to} = 'COLLECTED' THEN now() ELSE collected_at END
             WHERE id = ${id}`;
    if (to === "CANCELLED") await tx`UPDATE slots SET booked = GREATEST(booked - 1, 0) WHERE id = ${o.slotId}`;
  });
}
