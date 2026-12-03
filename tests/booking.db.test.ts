// Runs against a real Postgres when DATABASE_URL is set (skipped otherwise).
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const hasDb = !!process.env.DATABASE_URL;

describe.skipIf(!hasDb)("booking against Postgres", async () => {
  const { sql } = await import("@/lib/db");
  const { placeOrder } = await import("@/lib/booking");
  const { moveOrder } = await import("@/lib/queries");
  const { bookableSlotStarts } = await import("@/lib/slots");
  let userIds: string[] = [];
  let itemId = "";
  const slot = bookableSlotStarts(new Date(new Date().setUTCHours(0, 0, 0, 0)))[0]; // 08:00 IST today... from a time before opening
  const now = new Date(slot.getTime() - 60 * 60_000);

  beforeAll(async () => {
    await sql`DELETE FROM orders WHERE slot_id IN (SELECT id FROM slots WHERE starts_at = ${slot}) AND NOT is_demo`;
    await sql`DELETE FROM slots WHERE starts_at = ${slot}`;
    const users = await sql<{ id: string }[]>`
      INSERT INTO users (email, name, password_hash)
      SELECT 'race' || g || '@test.local', 'Racer ' || g, 'x' FROM generate_series(1, 20) g
      ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name RETURNING id`;
    userIds = users.map((u) => u.id);
    const [m] = await sql<{ id: string }[]>`SELECT id FROM menu_items WHERE available LIMIT 1`;
    itemId = m.id;
  });
  afterAll(async () => {
    await sql`DELETE FROM orders WHERE user_id = ANY(${userIds}::uuid[])`;
    await sql`DELETE FROM slots WHERE starts_at = ${slot}`;
    await sql`DELETE FROM users WHERE email LIKE '%@test.local'`;
    await sql.end();
  });

  it("never books more orders than the slot holds, even with 20 at once", async () => {
    const results = await Promise.allSettled(userIds.map((u) => placeOrder(u, slot.toISOString(), [{ menuItemId: itemId, qty: 1 }], undefined, now)));
    const ok = results.filter((r) => r.status === "fulfilled").length;
    const full = results.filter((r) => r.status === "rejected" && /filled up/.test(String((r as PromiseRejectedResult).reason))).length;
    const [s] = await sql<{ booked: number; capacity: number }[]>`SELECT booked, capacity FROM slots WHERE starts_at = ${slot}`;
    const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM orders o JOIN slots s ON s.id = o.slot_id WHERE s.starts_at = ${slot}`;
    expect(ok).toBe(s.capacity);
    expect(full).toBe(20 - s.capacity);
    expect(s.booked).toBe(s.capacity);
    expect(n).toBe(s.capacity);
  });

  it("frees the place when an order is cancelled, and blocks illegal moves", async () => {
    const [o] = await sql<{ id: string; userId: string }[]>`
      SELECT o.id, o.user_id FROM orders o JOIN slots s ON s.id = o.slot_id WHERE s.starts_at = ${slot} LIMIT 1`;
    await expect(moveOrder(o.id, "READY", { id: o.userId, role: "STUDENT" })).rejects.toThrow();
    await moveOrder(o.id, "CANCELLED", { id: o.userId, role: "STUDENT" });
    const [s] = await sql<{ booked: number; capacity: number }[]>`SELECT booked, capacity FROM slots WHERE starts_at = ${slot}`;
    expect(s.booked).toBe(s.capacity - 1);
    await expect(moveOrder(o.id, "PREPARING", { id: o.userId, role: "VENDOR" })).rejects.toThrow(/cancelled/);
  });
});
