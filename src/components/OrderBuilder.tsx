"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Minus, Plus, Clock } from "lucide-react";
import { api } from "@/lib/client";
import { MAX_QTY_PER_ITEM, rupees } from "@/lib/orders";

export type MenuItem = {
  id: string; name: string; description: string; category: string;
  pricePaise: number; prepMinutes: number; veg: boolean; available: boolean;
};
type Slot = { startsAt: string; capacity: number; booked: number };

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
const isRush = (iso: string) => { const [h] = hhmm(iso).split(":").map(Number); return h >= 11 && h < 13; };

export function OrderBuilder({ menu, signedIn, role }: { menu: MenuItem[]; signedIn: boolean; role: string | null }) {
  const router = useRouter();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const categories = useMemo(() => [...new Set(menu.map((m) => m.category))], [menu]);
  const [activeCat, setActiveCat] = useState(categories[0]);

  // keep the cart if the page reloads
  useEffect(() => { try { const c = localStorage.getItem("ql_cart"); if (c) setCart(JSON.parse(c)); } catch {} }, []);
  useEffect(() => { try { localStorage.setItem("ql_cart", JSON.stringify(cart)); } catch {} }, [cart]);

  const loadSlots = () => api<Slot[]>("/api/slots").then(setSlots).catch(() => setSlots([]));
  useEffect(() => { loadSlots(); const t = setInterval(loadSlots, 20_000); return () => clearInterval(t); }, []);

  const byId = useMemo(() => new Map(menu.map((m) => [m.id, m])), [menu]);
  const lines = Object.entries(cart).filter(([id, q]) => q > 0 && byId.get(id)?.available);
  const total = lines.reduce((s, [id, q]) => s + byId.get(id)!.pricePaise * q, 0);
  const count = lines.reduce((s, [, q]) => s + q, 0);
  const prepEta = lines.length ? Math.max(...lines.map(([id]) => byId.get(id)!.prepMinutes)) : 0;

  const setQty = (id: string, q: number) => setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(MAX_QTY_PER_ITEM, q)) }));

  async function place() {
    setError(null);
    if (!signedIn) { router.push("/login?next=/"); return; }
    if (!slot) { setError("Pick a pickup time."); return; }
    setBusy(true);
    try {
      const o = await api<{ id: string }>("/api/orders", {
        body: { slotStart: slot, items: lines.map(([menuItemId, qty]) => ({ menuItemId, qty })), note: note || undefined },
      });
      setCart({}); localStorage.removeItem("ql_cart");
      router.push(`/orders/${o.id}`);
    } catch (e) {
      setError((e as Error).message);
      loadSlots();
    } finally { setBusy(false); }
  }

  const jump = (c: string) => { setActiveCat(c); document.getElementById(`cat-${c}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); };

  return (
    <div className="order-grid">
      <section aria-label="Menu">
        <div className="cats" role="toolbar" aria-label="Categories">
          {categories.map((c) => <button key={c} className="cat" aria-pressed={c === activeCat} onClick={() => jump(c)}>{c}</button>)}
        </div>
        {categories.map((c) => (
          <div key={c} id={`cat-${c}`} className="menu-section">
            <h3>{c}</h3>
            <div className="panel" style={{ padding: "0 18px" }}>
              {menu.filter((m) => m.category === c).map((m) => {
                const q = cart[m.id] ?? 0;
                return (
                  <div key={m.id} className={`item${m.available ? "" : " off"}`}>
                    <div>
                      <div className="item-name"><span className={`foodmark${m.veg ? "" : " nonveg"}`} aria-label={m.veg ? "Vegetarian" : "Non-vegetarian"} />{m.name}</div>
                      {m.description && <p className="item-desc">{m.description}</p>}
                      <div className="item-meta"><span className="price num">{rupees(m.pricePaise)}</span><span>~{m.prepMinutes} min</span></div>
                    </div>
                    <div>
                      {!m.available ? <span className="soldout">Sold out</span>
                        : q === 0 ? <button className="add-btn" onClick={() => setQty(m.id, 1)}>ADD</button>
                        : (
                          <div className="stepper" role="group" aria-label={`Quantity of ${m.name}`}>
                            <button onClick={() => setQty(m.id, q - 1)} aria-label="Remove one"><Minus size={14} strokeWidth={2.5} /></button>
                            <output aria-live="polite">{q}</output>
                            <button onClick={() => setQty(m.id, q + 1)} disabled={q >= MAX_QTY_PER_ITEM} aria-label="Add one"><Plus size={14} strokeWidth={2.5} /></button>
                          </div>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      <aside className="panel cart" id="cart" aria-label="Your order">
        <h2>Your order {count > 0 && <span className="muted">· {count} item{count > 1 ? "s" : ""}</span>}</h2>
        {lines.length === 0 ? <p className="cart-empty">Nothing yet. Add something from the menu.</p> : (
          <>
            <ul className="cart-lines">
              {lines.map(([id, q]) => {
                const m = byId.get(id)!;
                return <li key={id}><span><span className={`foodmark${m.veg ? "" : " nonveg"}`} />{q} × {m.name}</span><span className="num">{rupees(m.pricePaise * q)}</span></li>;
              })}
            </ul>
            <div className="subtotal"><span>Total</span><span className="num">{rupees(total)}</span></div>
          </>
        )}

        <div className="slot-head">
          <strong style={{ fontSize: 14 }}>Pickup time</strong>
          {prepEta > 0 && <span className="muted"><Clock size={12} style={{ verticalAlign: -1 }} /> ready in ~{prepEta} min</span>}
        </div>
        {slots === null ? <p className="muted">Loading times…</p>
          : slots.length === 0 ? <p className="muted">The canteen is closed for today. Ordering opens again at 08:00.</p>
          : (
            <div className="slots" role="radiogroup" aria-label="Pickup slot">
              {slots.map((s) => {
                const left = s.capacity - s.booked;
                const full = left <= 0;
                return (
                  <button key={s.startsAt} role="radio" aria-checked={slot === s.startsAt} disabled={full}
                    className={`slot${left <= 2 && !full ? " busy" : ""}`} onClick={() => setSlot(s.startsAt)}>
                    <time className="num">{hhmm(s.startsAt)}</time>
                    <span className="meter" aria-hidden>{Array.from({ length: s.capacity }, (_, i) => <i key={i} className={i < s.booked ? "on" : ""} />)}</span>
                    <span className="left">{full ? "Full" : `${left} left`}</span>
                  </button>
                );
              })}
            </div>
          )}
        {slots?.some((s) => isRush(s.startsAt)) && <p className="rush-hint">11:00–13:00 fills up first. Pick a slot just before or after if you can.</p>}

        <label className="field" style={{ marginTop: 14 }}>
          <span>Note for the counter <span className="muted">(optional)</span></span>
          <textarea className="input" rows={2} maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Less spicy, no onion…" />
        </label>

        {error && <p className="error" role="alert">{error}</p>}
        {role === "VENDOR" ? <p className="muted">You're signed in as the counter. <Link href="/vendor">Open the counter board</Link>.</p> : (
          <button className="btn accent block" disabled={busy || (signedIn && lines.length === 0)} onClick={place}>
            {!signedIn ? "Sign in to order" : busy ? "Placing order…" : `Place order${total ? " · " + rupees(total) : ""}`}
          </button>
        )}
        <p className="muted" style={{ marginTop: 10 }}>Pay at the counter when you collect.</p>
      </aside>
      {count > 0 && (
        <a href="#cart" className="mobile-cartbar">
          <span>{count} item{count > 1 ? "s" : ""} · <b className="num">{rupees(total)}</b></span>
          <span>Choose pickup time</span>
        </a>
      )}
    </div>
  );
}
