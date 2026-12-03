import { pageGuard } from "@/lib/guard";
import { adminStats } from "@/lib/stats";
import { rupees } from "@/lib/orders";

export const dynamic = "force-dynamic";
export const metadata = { title: "Insights · QueueLess Live" };

export default async function Admin() {
  await pageGuard("/admin", "ADMIN");
  const { summary, bySlot, topItems, daily } = await adminStats();
  const maxSlot = Math.max(1, ...bySlot.map((s) => s.avgOrders));
  const busiest = [...bySlot].sort((a, b) => b.avgOrders - a.avgOrders)[0];
  const maxItem = Math.max(1, ...topItems.map((t) => t.units));
  const rush = (slot: string) => slot >= "11:00" && slot < "13:00";
  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Insights</h1>
          <p className="lede">The last 7 days and today. Past days are seeded demo orders shaped like a real lunch rush, plus any real orders placed in the app.</p>
        </div>
      </div>
      <div className="tiles">
        <div className="panel tile"><div className="k">Orders</div><div className="v num">{summary.orders.toLocaleString("en-IN")}</div></div>
        <div className="panel tile"><div className="k">Revenue</div><div className="v num">{rupees(summary.revenuePaise)}</div></div>
        <div className="panel tile"><div className="k">In 11:00–13:00</div><div className="v num">{summary.rushShare ?? 0}%</div></div>
        <div className="panel tile"><div className="k">Avg. prep time</div><div className="v num">{summary.avgReadyMin ?? "–"} min</div></div>
      </div>
      <div className="two">
        <section className="panel" style={{ padding: 18 }}>
          <h2>Orders per 15-minute slot</h2>
          <p className="muted" style={{ margin: "-6px 0 8px" }}>
            Average per day. Highlighted bars are the lunch rush. {busiest && <>Busiest: <b className="num">{busiest.slot}</b>, {busiest.fillPct}% of capacity.</>}
          </p>
          <div className="bars" role="img" aria-label="Orders per slot">
            {bySlot.map((s) => (
              <div key={s.slot} className={rush(s.slot) ? "rush" : ""} style={{ height: `${(100 * s.avgOrders) / maxSlot}%` }}
                title={`${s.slot}: ${s.avgOrders} orders, ${s.fillPct}% full`} />
            ))}
          </div>
          <div className="bar-axis"><span>{bySlot[0]?.slot}</span><span>12:00</span><span>{bySlot.at(-1)?.slot}</span></div>
        </section>
        <section className="panel" style={{ padding: 18 }}>
          <h2>Best sellers</h2>
          <table className="plain">
            <thead><tr><th>Item</th><th className="r">Units</th><th className="r">Revenue</th></tr></thead>
            <tbody>
              {topItems.map((t) => (
                <tr key={t.name}>
                  <td>{t.name}<div style={{ height: 3, background: "var(--line)", marginTop: 4, borderRadius: 2 }}>
                    <div style={{ width: `${(100 * t.units) / maxItem}%`, height: 3, background: "var(--ink-3)", borderRadius: 2 }} /></div></td>
                  <td className="r num">{t.units}</td><td className="r num">{rupees(t.revenuePaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
      <section className="panel" style={{ padding: 18, marginTop: 16 }}>
        <h2>Orders per day</h2>
        <table className="plain"><tbody>
          {daily.map((d) => <tr key={d.day}><td style={{ width: 90 }}>{d.day}</td><td className="r num" style={{ width: 60 }}>{d.orders}</td><td style={{ paddingLeft: 16 }}>
            <div style={{ height: 8, width: `${(100 * d.orders) / Math.max(...daily.map((x) => x.orders))}%`, background: "var(--line-2)", borderRadius: 4 }} /></td></tr>)}
        </tbody></table>
        <p className="muted" style={{ marginTop: 12 }}>Cancelled: {summary.cancelled}. The rush pattern here follows my QueueLess study of 135,356 real orders, where 38% arrived between 11:00 and 13:00.</p>
      </section>
    </main>
  );
}
