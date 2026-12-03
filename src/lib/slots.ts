// Pickup-slot rules. All times are Indian Standard Time (UTC+05:30, no daylight saving).

export const SLOT_MINUTES = 15;
export const SLOT_CAPACITY = 8;          // orders one counter can hand over in 15 minutes
export const OPEN_MINUTE = 8 * 60;       // 08:00
export const CLOSE_MINUTE = 20 * 60;     // 20:00 (last slot starts 19:45)
export const LEAD_MINUTES = 10;          // the kitchen needs at least 10 minutes
const IST_OFFSET_MS = 330 * 60 * 1000;

/** Minutes since IST midnight for a given instant. */
export function istMinuteOfDay(d: Date): number {
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  return ist.getUTCHours() * 60 + ist.getUTCMinutes();
}

/** The UTC instant of IST midnight for the IST day containing `d`. */
export function istMidnight(d: Date): Date {
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - IST_OFFSET_MS);
}

/** Slot start times still bookable today (at least LEAD_MINUTES ahead, inside opening hours). */
export function bookableSlotStarts(now: Date): Date[] {
  const midnight = istMidnight(now);
  const nowMin = istMinuteOfDay(now) + now.getUTCSeconds() / 60;
  const out: Date[] = [];
  for (let m = OPEN_MINUTE; m < CLOSE_MINUTE; m += SLOT_MINUTES) {
    if (m >= nowMin + LEAD_MINUTES) out.push(new Date(midnight.getTime() + m * 60_000));
  }
  return out;
}

export function isBookable(start: Date, now: Date): boolean {
  return bookableSlotStarts(now).some((s) => s.getTime() === start.getTime());
}

/** "12:45" in IST. */
export function formatSlot(d: Date): string {
  const m = istMinuteOfDay(d);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function slotLabel(d: Date): string {
  const end = new Date(d.getTime() + SLOT_MINUTES * 60_000);
  return `${formatSlot(d)} – ${formatSlot(end)}`;
}

/** Lunch rush window used by the analytics page. */
export function isRush(d: Date): boolean {
  const m = istMinuteOfDay(d);
  return m >= 11 * 60 && m < 13 * 60;
}
