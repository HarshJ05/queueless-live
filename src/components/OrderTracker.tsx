"use client";
import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import type { OrderView } from "@/lib/queries";
import { rupees } from "@/lib/orders";
import { api, time } from "@/lib/client";
import { useLive } from "@/lib/useLive";

const STEPS = [
  { key: "PLACED", label: "Order placed", at: "createdAt" },
  { key: "PREPARING", label: "Being prepared", at: "preparingAt" },
  { key: "READY", label: "Ready at the counter", at: "readyAt" },
  { key: "COLLECTED", label: "Collected", at: "collectedAt" },
] as const;
const RANK: Record<string, number> = { PLACED: 0, PREPARING: 1, READY: 2, COLLECTED: 3 };

export function OrderTracker({ initial, canCancel }: { initial: OrderView; canCancel: boolean }) {
  const [o, setO] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const done = o.status === "COLLECTED" || o.status === "CANCELLED";
  const live = useLive<OrderView | null>(`/api/stream?channel=order&id=${o.id}`, "order", (d) => d && setO(d));
  const rank = RANK[o.status] ?? -1;
  const slotEnd = new Date(new Date(o.slotStart).getTime() + 15 * 60_000).toISOString();

  async function cancel() {
    if (!confirm("Cancel this order? Your slot will be released.")) return;
    try { setO(await api<OrderView>(`/api/orders/${o.id}`, { method: "PATCH", body: { status: "CANCELLED" } })); }
    catch (e) { setError((e as Error).message); }
  }

  return (
    <div className="ticket panel">
      <div className="ticket-top">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="muted">Show this code at the counter</span>
          {!done && <span className={`live${live ? " on" : ""}`}>{live ? "Live" : "Connecting"}</span>}
        </div>
        <div className="ticket-code mono">{o.code}</div>
        <div style={{ fontWeight: 600 }}>Pickup <span className="num">{time(o.slotStart)}–{time(slotEnd)}</span></div>
        <div className="muted">{new Date(o.slotStart).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}</div>
      </div>
      <div className="ticket-tear" />
      <div className="ticket-body">
        {o.status === "READY" && <div className="status-banner ready">Your food is ready. Head to the counter.</div>}
        {o.status === "CANCELLED" && <div className="status-banner cancel">This order was cancelled.</div>}
        {o.status === "COLLECTED" && <div className="status-banner wait">Collected at {time(o.collectedAt)}. Enjoy your meal.</div>}
        {o.status !== "CANCELLED" && (
          <ol className="steps">
            {STEPS.map((s, i) => {
              const state = i < rank || (i === rank && i === 3) ? "done" : i === rank ? "now" : "";
              const at = o[s.at as keyof OrderView] as string | null;
              return (
                <li key={s.key} className={state}>
                  <span className="dot">{state === "done" && <Check size={13} strokeWidth={3} />}</span>
                  <span className="label">{s.label}</span>
                  <span className="at num">{i <= rank ? time(at) : ""}</span>
                </li>
              );
            })}
          </ol>
        )}
        <ul className="ticket-items">
          {o.items.map((i) => <li key={i.name}><span className={`foodmark${i.veg ? "" : " nonveg"}`} />{i.qty} × {i.name}</li>)}
        </ul>
        {o.note && <p className="muted" style={{ margin: "10px 0 0" }}>Note: {o.note}</p>}
        <div className="subtotal" style={{ marginTop: 12 }}><span>Pay at counter</span><span className="num">{rupees(o.totalPaise)}</span></div>
        {error && <p className="error">{error}</p>}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
          <Link href="/orders" className="linkbtn">All my orders</Link>
          {canCancel && o.status === "PLACED" && <button className="btn sm ghost" onClick={cancel}>Cancel order</button>}
        </div>
      </div>
    </div>
  );
}
