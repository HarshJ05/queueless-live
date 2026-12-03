import { getSession } from "@/lib/auth";
import { boardOrders, boardVersion, getOrder, getOrderOwner } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const POLL_MS = 1500;
const LIFETIME_MS = 50_000; // close before the serverless time limit; EventSource reconnects by itself

/**
 * Server-Sent Events.
 *   /api/stream?channel=board          vendor board: sends the whole board when anything changes
 *   /api/stream?channel=order&id=...   one order: sends it when its status changes
 * The server checks Postgres every 1.5 s and only pushes when the data actually changed.
 */
export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return new Response("Please sign in first.", { status: 401 });
  const url = new URL(req.url);
  const channel = url.searchParams.get("channel");
  const id = url.searchParams.get("id") ?? "";

  if (channel === "board" && s.role === "STUDENT") return new Response("Forbidden", { status: 403 });
  if (channel === "order") {
    const owner = await getOrderOwner(id);
    if (!owner || (owner !== s.id && s.role === "STUDENT")) return new Response("Not found", { status: 404 });
  } else if (channel !== "board") {
    return new Response("Unknown channel", { status: 400 });
  }

  const enc = new TextEncoder();
  let closed = false;
  req.signal.addEventListener("abort", () => { closed = true; });

  const stream = new ReadableStream({
    async start(ctrl) {
      const send = (event: string, data: unknown) => ctrl.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      ctrl.enqueue(enc.encode("retry: 1000\n\n"));
      const started = Date.now();
      let last = "";
      try {
        while (!closed && Date.now() - started < LIFETIME_MS) {
          if (channel === "board") {
            const v = await boardVersion();
            if (v !== last) { last = v; send("board", await boardOrders()); }
          } else {
            const o = await getOrder(id);
            const v = o ? `${o.status}:${o.updatedAt}` : "gone";
            if (v !== last) { last = v; send("order", o); }
          }
          ctrl.enqueue(enc.encode(": ping\n\n")); // keeps proxies from closing an idle connection
          await new Promise((r) => setTimeout(r, POLL_MS));
        }
      } catch {
        // client went away or the DB hiccuped: just end, the browser reconnects
      }
      try { ctrl.close(); } catch {}
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" },
  });
}
