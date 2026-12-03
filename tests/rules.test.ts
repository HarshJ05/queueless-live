import { describe, expect, it } from "vitest";
import { bookableSlotStarts, formatSlot, isBookable, istMidnight, slotLabel } from "@/lib/slots";
import { canMove, nextStatus, normaliseCart, pickupCode, totalPaise } from "@/lib/orders";

const ist = (s: string) => new Date(s + "+05:30");

describe("pickup slots", () => {
  it("only offers slots at least 10 minutes ahead, inside opening hours", () => {
    const starts = bookableSlotStarts(ist("2026-12-03T12:07:00"));
    expect(formatSlot(starts[0])).toBe("12:30");          // 12:15 is only 8 minutes away
    expect(formatSlot(starts.at(-1)!)).toBe("19:45");
    expect(starts).toHaveLength(30);
  });
  it("offers every slot before opening and none after closing", () => {
    expect(bookableSlotStarts(ist("2026-12-03T06:00:00"))).toHaveLength(48);
    expect(bookableSlotStarts(ist("2026-12-03T19:40:00"))).toHaveLength(0);
  });
  it("uses IST midnight even when the UTC date is different", () => {
    expect(istMidnight(ist("2026-12-03T01:00:00")).toISOString()).toBe("2026-12-02T18:30:00.000Z");
  });
  it("rejects slots that aren't on the 15-minute grid or have passed", () => {
    const now = ist("2026-12-03T10:00:00");
    expect(isBookable(ist("2026-12-03T12:15:00"), now)).toBe(true);
    expect(isBookable(ist("2026-12-03T12:20:00"), now)).toBe(false);
    expect(isBookable(ist("2026-12-03T09:45:00"), now)).toBe(false);
  });
  it("labels a slot in IST", () => {
    expect(slotLabel(ist("2026-12-03T13:45:00"))).toBe("13:45 – 14:00");
  });
});

describe("order status", () => {
  it("allows only forward moves", () => {
    expect(canMove("PLACED", "PREPARING")).toBe(true);
    expect(canMove("PREPARING", "READY")).toBe(true);
    expect(canMove("READY", "COLLECTED")).toBe(true);
    expect(canMove("READY", "PLACED")).toBe(false);
    expect(canMove("COLLECTED", "CANCELLED")).toBe(false);
    expect(canMove("READY", "CANCELLED")).toBe(false);
  });
  it("knows the next step", () => {
    expect(nextStatus("PLACED")).toBe("PREPARING");
    expect(nextStatus("COLLECTED")).toBeNull();
  });
});

describe("cart", () => {
  it("merges duplicate lines", () => {
    expect(normaliseCart([{ menuItemId: "a", qty: 1 }, { menuItemId: "a", qty: 2 }])).toEqual([{ menuItemId: "a", qty: 3 }]);
  });
  it("rejects bad quantities and empty carts", () => {
    expect(() => normaliseCart([])).toThrow(/empty/);
    expect(() => normaliseCart([{ menuItemId: "a", qty: 0 }])).toThrow();
    expect(() => normaliseCart([{ menuItemId: "a", qty: 1.5 }])).toThrow();
    expect(() => normaliseCart([{ menuItemId: "a", qty: 6 }])).toThrow(/At most 5/);
  });
  it("prices from the server's menu, never the browser", () => {
    const prices = new Map([["a", 6000], ["b", 1500]]);
    expect(totalPaise([{ menuItemId: "a", qty: 2 }, { menuItemId: "b", qty: 1 }], prices)).toBe(13500);
    expect(() => totalPaise([{ menuItemId: "x", qty: 1 }], prices)).toThrow(/no longer on the menu/);
  });
  it("makes 4-character pickup codes without look-alike characters", () => {
    for (let i = 0; i < 200; i++) expect(pickupCode()).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
  });
});
