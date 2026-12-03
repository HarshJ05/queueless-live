import Link from "next/link";
import { pageGuard } from "@/lib/guard";
import { myOrders } from "@/lib/queries";
import { rupees, STATUS_LABEL } from "@/lib/orders";
import { slotLabel } from "@/lib/slots";

export const dynamic = "force-dynamic";
export const metadata = { title: "My orders · QueueLess Live" };

export default async function Orders() {
  const s = await pageGuard("/orders", "STUDENT", "ADMIN");
  const orders = await myOrders(s.id);
  return (
    <main className="page" style={{ maxWidth: 820 }}>
      <div className="page-head"><div><h1>My orders</h1><p className="lede">Your last 30 orders. Open one to see it update live.</p></div></div>
      {orders.length === 0 ? (
        <div className="panel" style={{ padding: 28, textAlign: "center" }}>
          <p style={{ margin: "0 0 14px" }}>No orders yet.</p>
          <Link className="btn accent" href="/">Browse the menu</Link>
        </div>
      ) : (
        <div className="panel">
          {orders.map((o) => (
            <Link key={o.id} href={`/orders/${o.id}`} className="order-row">
              <span className="mono" style={{ fontWeight: 700, letterSpacing: ".08em" }}>{o.code}</span>
              <span>
                <span style={{ fontWeight: 600 }}>{slotLabel(new Date(o.slotStart))}</span>
                <span className="muted"> · {new Date(o.slotStart).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}</span>
                <span className="muted hide-sm" style={{ display: "block" }}>{o.items.map((i) => `${i.qty} × ${i.name}`).join(", ")}</span>
              </span>
              <span className="num hide-sm">{rupees(o.totalPaise)}</span>
              <span className={`pill ${o.status}`}>{STATUS_LABEL[o.status]}</span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
