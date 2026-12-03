import { sql } from "./db";
import { istMidnight } from "./slots";

/** The last 7 full days plus today (includes the seeded demo orders). Times are in IST. */
export async function adminStats() {
  const since = new Date(istMidnight(new Date()).getTime() - 7 * 86_400_000);
  const [summary] = await sql<{ orders: number; revenuePaise: number; cancelled: number; avgReadyMin: number | null; rushShare: number }[]>`
    SELECT count(*)::int AS orders,
           COALESCE(sum(o.total_paise) FILTER (WHERE o.status <> 'CANCELLED'), 0)::int AS revenue_paise,
           count(*) FILTER (WHERE o.status = 'CANCELLED')::int AS cancelled,
           round(avg(extract(epoch FROM (o.ready_at - o.preparing_at)) / 60)::numeric, 1)::float AS avg_ready_min,
           round(100.0 * count(*) FILTER (WHERE (s.starts_at AT TIME ZONE 'Asia/Kolkata')::time >= '11:00'
                                          AND (s.starts_at AT TIME ZONE 'Asia/Kolkata')::time < '13:00') / NULLIF(count(*), 0), 1)::float AS rush_share
    FROM orders o JOIN slots s ON s.id = o.slot_id WHERE s.starts_at >= ${since}`;

  // average orders per 15-minute slot of the day, with how full the slot was
  const bySlot = await sql<{ slot: string; avgOrders: number; fillPct: number }[]>`
    SELECT to_char(s.starts_at AT TIME ZONE 'Asia/Kolkata', 'HH24:MI') AS slot,
           round(avg(s.booked)::numeric, 1)::float AS avg_orders,
           round(100 * avg(s.booked::numeric / s.capacity), 0)::int AS fill_pct
    FROM slots s WHERE s.starts_at >= ${since}
    GROUP BY 1 ORDER BY 1`;

  const topItems = await sql<{ name: string; units: number; revenuePaise: number }[]>`
    SELECT m.name, sum(oi.qty)::int AS units, sum(oi.qty * oi.price_paise)::int AS revenue_paise
    FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN slots s ON s.id = o.slot_id JOIN menu_items m ON m.id = oi.menu_item_id
    WHERE s.starts_at >= ${since} AND o.status <> 'CANCELLED'
    GROUP BY m.name ORDER BY units DESC LIMIT 8`;

  const daily = await sql<{ day: string; orders: number }[]>`
    SELECT to_char(s.starts_at AT TIME ZONE 'Asia/Kolkata', 'Dy DD') AS day, count(*)::int AS orders
    FROM orders o JOIN slots s ON s.id = o.slot_id WHERE s.starts_at >= ${since}
    GROUP BY 1, date_trunc('day', s.starts_at AT TIME ZONE 'Asia/Kolkata') ORDER BY date_trunc('day', s.starts_at AT TIME ZONE 'Asia/Kolkata')`;

  return { summary, bySlot, topItems, daily };
}
