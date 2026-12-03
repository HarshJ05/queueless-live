"use client";
import { useEffect, useRef, useState } from "react";
import type { OrderView } from "@/lib/queries";
import { nextStatus, Status } from "@/lib/orders";
import { api, time } from "@/lib/client";
import { useLive } from "@/lib/useLive";

const COLS: { status: Status; title: string; action: string }[] = [
  { status: "PLACED", title: "New", action: "Start" },
  { status: "PREPARING", title: "Preparing", action: "Mark ready" },
  { status: "READY", title: "Ready for pickup", action: "Collected" },
];
type Item = { id: string; name: string; available: boolean; veg: boolean };

export function VendorBoard({ initial, menu: initialMenu }: { initial: OrderView[]; menu: Item[] }) {
  const [orders, setOrders] = useState(initial);
  const [menu, setMenu] = useState(initialMenu);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const seen = useRef(new Set(initial.map((o) => o.id)));
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  const live = useLive<OrderView[]>("/api/stream?channel=board", "board", (list) => {
    const added = list.filter((o) => !seen.current.has(o.id)).map((o) => o.id);
    added.forEach((id) => seen.current.add(id));
    if (added.length) setFresh(new Set(added));
    setOrders(list);
  });
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);

  async function move(o: OrderView, to: Status) {
    setPending(o.id); setError(null);
    try {
      const updated = await api<OrderView>(`/api/orders/${o.id}`, { method: "PATCH", body: { status: to } });
      setOrders((list) => list.map((x) => (x.id === o.id ? updated : x)));
    } catch (e) { setError((e as Error).message); } finally { setPending(null); }
  }

  async function toggle(item: Item) {
    setMenu((m) => m.map((x) => (x.id === item.id ? { ...x, available: !x.available } : x)));
    try { await api(`/api/menu/${item.id}`, { method: "PATCH", body: { available: !item.available } }); }
    catch (e) { setError((e as Error).message); setMenu((m) => m.map((x) => (x.id === item.id ? item : x))); }
  }

  const collectedToday = orders.filter((o) => o.status === "COLLECTED").length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Counter</h1>
          <p className="lede">Today&apos;s orders by pickup time. New orders appear here on their own.</p>
        </div>
        <div style={{ textAlign: "right" }}>
          <span className={`live${live ? " on" : ""}`}>{live ? "Live" : "Reconnecting"}</span>
          <div className="muted">{collectedToday} collected today</div>
        </div>
      </div>
      {error && <p className="error" role="alert" style={{ marginBottom: 12 }}>{error}</p>}
      <div className="board">
        {COLS.map((col) => {
          const list = orders.filter((o) => o.status === col.status);
          return (
            <section key={col.status} className="col" aria-label={col.title}>
              <div className="col-head"><span>{col.title}</span><span className="count num">{list.length}</span></div>
              {list.length === 0 && <div className="empty-col">Nothing here</div>}
              {list.map((o) => {
                const late = col.status !== "READY" && new Date(o.slotStart).getTime() < now;
                const next = nextStatus(o.status);
                return (
                  <article key={o.id} className={`kot${fresh.has(o.id) ? " fresh" : ""}`}>
                    <div className="kot-top">
                      <span className="kot-code mono">{o.code}</span>
                      <span className={`kot-slot num${late ? " late" : ""}`} title={late ? "Pickup time has started" : undefined}>{time(o.slotStart)}</span>
                    </div>
                    <ul>{o.items.map((i) => <li key={i.name}><b className="num">{i.qty}×</b><span className={`foodmark${i.veg ? "" : " nonveg"}`} />{i.name}</li>)}</ul>
                    {o.note && <div className="kot-note">{o.note}</div>}
                    <div className="kot-foot">
                      <span className="muted">{o.customer}</span>
                      <span style={{ display: "flex", gap: 6 }}>
                        {col.status === "PLACED" && <button className="btn sm ghost" disabled={pending === o.id} onClick={() => move(o, "CANCELLED")}>Reject</button>}
                        {next && <button className="btn sm" disabled={pending === o.id} onClick={() => move(o, next)}>{col.action}</button>}
                      </span>
                    </div>
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>

      <section className="panel stock">
        <h2>Stock</h2>
        <p className="muted" style={{ margin: "-6px 0 10px" }}>Switch off anything that has run out. Students see it as sold out straight away.</p>
        <div className="stock-grid">
          {menu.map((m) => (
            <div key={m.id} className="toggle">
              <span style={{ display: "flex", gap: 8, alignItems: "center" }}><span className={`foodmark${m.veg ? "" : " nonveg"}`} />{m.name}</span>
              <button className="switch" role="switch" aria-checked={m.available} aria-label={`${m.name} in stock`} onClick={() => toggle(m)} />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
