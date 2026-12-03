// Order rules that don't need the database, so they can be unit-tested.

export const STATUSES = ["PLACED", "PREPARING", "READY", "COLLECTED", "CANCELLED"] as const;
export type Status = (typeof STATUSES)[number];

/** Which status changes a vendor may make. Anything else is rejected by the API. */
const NEXT: Record<Status, Status[]> = {
  PLACED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["COLLECTED"],
  COLLECTED: [],
  CANCELLED: [],
};

export function canMove(from: Status, to: Status): boolean {
  return NEXT[from].includes(to);
}

export function nextStatus(from: Status): Status | null {
  const n = NEXT[from].find((s) => s !== "CANCELLED");
  return n ?? null;
}

export const STATUS_LABEL: Record<Status, string> = {
  PLACED: "Order placed",
  PREPARING: "Being prepared",
  READY: "Ready for pickup",
  COLLECTED: "Collected",
  CANCELLED: "Cancelled",
};

export type CartLine = { menuItemId: string; qty: number };

export const MAX_QTY_PER_ITEM = 5;
export const MAX_LINES = 10;

/** Merge duplicate lines and validate quantities. Throws with a user-facing message. */
export function normaliseCart(lines: CartLine[]): CartLine[] {
  const merged = new Map<string, number>();
  for (const l of lines) {
    if (!Number.isInteger(l.qty) || l.qty < 1) throw new Error("Quantities must be whole numbers above zero.");
    merged.set(l.menuItemId, (merged.get(l.menuItemId) ?? 0) + l.qty);
  }
  if (merged.size === 0) throw new Error("Your cart is empty.");
  if (merged.size > MAX_LINES) throw new Error(`At most ${MAX_LINES} different items per order.`);
  for (const [, q] of merged) if (q > MAX_QTY_PER_ITEM) throw new Error(`At most ${MAX_QTY_PER_ITEM} of one item per order.`);
  return [...merged].map(([menuItemId, qty]) => ({ menuItemId, qty }));
}

/** Total in paise, using prices from the database (never prices sent by the browser). */
export function totalPaise(lines: CartLine[], priceOf: Map<string, number>): number {
  return lines.reduce((sum, l) => {
    const p = priceOf.get(l.menuItemId);
    if (p === undefined) throw new Error("An item in your cart is no longer on the menu.");
    return sum + p * l.qty;
  }, 0);
}

export function rupees(paise: number): string {
  return "₹" + (paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

/** Short code read out at the counter, e.g. "K7Q2". No 0/O or 1/I to avoid confusion. */
export function pickupCode(rand: () => number = Math.random): string {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 4; i++) s += A[Math.floor(rand() * A.length)];
  return s;
}
