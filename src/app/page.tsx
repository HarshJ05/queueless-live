import { sql } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { OrderBuilder, MenuItem } from "@/components/OrderBuilder";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [menu, session] = await Promise.all([
    sql<MenuItem[]>`SELECT id, name, description, category, price_paise, prep_minutes, veg, available FROM menu_items ORDER BY sort_order`,
    getSession(),
  ]);
  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Main canteen</h1>
          <p className="lede">Order ahead, pick a 15-minute pickup slot, and collect with your 4-letter code. No queue at the counter.</p>
        </div>
      </div>
      <OrderBuilder menu={[...menu]} signedIn={!!session} role={session?.role ?? null} />
    </main>
  );
}
