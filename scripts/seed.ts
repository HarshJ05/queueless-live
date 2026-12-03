// Idempotent seed, safe on every deploy: demo accounts, the menu, and 7 past days of
// demo orders (is_demo = true) so the analytics page has something to show.
import postgres from "postgres";
import bcrypt from "bcryptjs";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const sql = postgres(url, { max: 1, onnotice: () => {} });

// name, description, category, price (rupees), prep minutes, veg
const MENU: [string, string, string, number, number, boolean][] = [
  ["Masala Dosa", "Crisp dosa, potato masala, sambar and two chutneys", "South Indian", 60, 8, true],
  ["Idli Vada", "Two idlis and a medu vada with sambar", "South Indian", 45, 5, true],
  ["Veg Thali", "Dal, sabzi, rice, 3 rotis, salad and pickle", "Meals", 90, 4, true],
  ["Rajma Chawal", "Kidney-bean curry with steamed rice", "Meals", 70, 3, true],
  ["Chicken Biryani", "Dum biryani with raita", "Meals", 130, 4, false],
  ["Paneer Kathi Roll", "Spiced paneer, onions and mint chutney in a paratha", "Rolls", 75, 6, true],
  ["Egg Roll", "Double egg and onions in a paratha", "Rolls", 55, 6, false],
  ["Chole Bhature", "Two bhaturas with chole and pickle", "North Indian", 80, 7, true],
  ["Aloo Paratha", "Two parathas with curd and butter", "North Indian", 60, 8, true],
  ["Veg Sandwich", "Grilled, with green chutney", "Snacks", 40, 5, true],
  ["Samosa", "Two, with tamarind chutney", "Snacks", 30, 2, true],
  ["Maggi", "Masala, with veggies", "Snacks", 40, 6, true],
  ["Masala Chai", "Cutting chai", "Drinks", 15, 2, true],
  ["Cold Coffee", "With ice cream on request", "Drinks", 50, 3, true],
  ["Fresh Lime Soda", "Sweet or salted", "Drinks", 35, 2, true],
];

async function main() {
  const hash = await bcrypt.hash("demo1234", 10);
  for (const [email, name, role] of [
    ["student@queueless.demo", "Aarav", "STUDENT"],
    ["vendor@queueless.demo", "Main canteen", "VENDOR"],
    ["admin@queueless.demo", "Admin", "ADMIN"],
  ]) {
    await sql`INSERT INTO users (email, name, password_hash, role) VALUES (${email}, ${name}, ${hash}, ${role})
              ON CONFLICT (email) DO NOTHING`;
  }
  for (const [i, [name, description, category, rupees, prep, veg]] of MENU.entries()) {
    await sql`INSERT INTO menu_items (name, description, category, price_paise, prep_minutes, veg, sort_order)
              VALUES (${name}, ${description}, ${category}, ${rupees * 100}, ${prep}, ${veg}, ${i})
              ON CONFLICT (name) DO NOTHING`;
  }
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM orders WHERE is_demo`;
  if (n === 0) await demoOrders();
  console.log("seed ok");
}

async function demoOrders() {
  const [student] = await sql`SELECT id FROM users WHERE email = 'student@queueless.demo'`;
  const items = await sql<{ id: string; price_paise: number }[]>`SELECT id, price_paise FROM menu_items`;
  let s = 42;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
  const IST = 330 * 60_000;
  const t = new Date(Date.now() + IST);
  // demand: a sharp lunch peak around 12:15 and a smaller evening one
  const w = (m: number) => 7 * Math.exp(-((m - 735) ** 2) / 3200) + 2.5 * Math.exp(-((m - 1020) ** 2) / 5000) + 0.6;
  let k = 0;
  await sql.begin(async (tx) => {
    for (let d = 7; d >= 1; d--) {
      const midnight = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - d) - IST;
      for (let m = 480; m < 1200; m += 15) {
        const startsAt = new Date(midnight + m * 60_000);
        const count = Math.min(8, Math.round(w(m) * (0.7 + rnd() * 0.6)));
        if (!count) continue;
        const [slot] = await tx`INSERT INTO slots (starts_at, capacity, booked) VALUES (${startsAt}, 8, ${count})
                                ON CONFLICT (starts_at) DO UPDATE SET booked = EXCLUDED.booked RETURNING id`;
        for (let j = 0; j < count; j++) {
          const picks = [...new Map(Array.from({ length: 1 + Math.floor(rnd() * 2.2) },
            () => items[Math.floor(rnd() * items.length)]).map((p) => [p.id, p])).values()];
          const total = picks.reduce((a, p) => a + p.price_paise, 0);
          const created = new Date(startsAt.getTime() - (10 + rnd() * 60) * 60_000);
          const prep = new Date(startsAt.getTime() - (3 + rnd() * 8) * 60_000);
          const ready = new Date(prep.getTime() + (3 + rnd() * 7) * 60_000);
          const cancelled = rnd() < 0.03;
          const [o] = await tx`INSERT INTO orders (code, user_id, slot_id, status, total_paise, is_demo, created_at, updated_at,
                                 preparing_at, ready_at, collected_at)
            VALUES (${"D" + String(++k).padStart(4, "0")}, ${student.id}, ${slot.id}, ${cancelled ? "CANCELLED" : "COLLECTED"},
                    ${total}, true, ${created}, ${ready}, ${cancelled ? null : prep}, ${cancelled ? null : ready},
                    ${cancelled ? null : new Date(ready.getTime() + rnd() * 6 * 60_000)})
            RETURNING id`;
          for (const p of picks) await tx`INSERT INTO order_items (order_id, menu_item_id, qty, price_paise)
                                          VALUES (${o.id}, ${p.id}, 1, ${p.price_paise})`;
        }
      }
    }
  });
}

main().then(() => sql.end()).catch(async (e) => { console.error(e); await sql.end(); process.exit(1); });
