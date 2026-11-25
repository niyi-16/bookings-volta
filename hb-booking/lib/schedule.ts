import type { Booking } from "./data";
import { displayName } from "./data";
import { formatRange, hoursBetween } from "./time";

export const SHOW_NAMES = process.env.SHOW_BOOKER_NAMES !== "false";

export type SlotState = "free" | "mine" | "booked" | "past";

export type Slot = { hour: number; state: SlotState; booking?: Booking };

/** One entry per opening hour for a machine on a given day. */
export function slotsFor(opts: {
  open: number;
  close: number;
  bookings: Booking[];
  memberId: number;
  isToday: boolean;
  nowHour: number;
}): Slot[] {
  return hoursBetween(opts.open, opts.close).map((hour) => {
    const booking = opts.bookings.find((b) => hour >= b.start_hour && hour < b.end_hour);
    if (booking) return { hour, booking, state: booking.member_id === opts.memberId ? "mine" : "booked" };
    if (opts.isToday && hour <= opts.nowHour) return { hour, state: "past" };
    return { hour, state: "free" };
  });
}

/** "Free 5–6 pm, 8–9 pm" style ranges of consecutive free hours. */
export function freeRanges(slots: Slot[]) {
  const ranges: string[] = [];
  let start: number | null = null;
  slots.forEach((s, i) => {
    if (s.state === "free" && start === null) start = s.hour;
    const next = slots[i + 1];
    if (start !== null && (s.state !== "free" || !next)) {
      const end = s.state === "free" ? s.hour + 1 : s.hour;
      ranges.push(formatRange(start, end));
      start = null;
    }
  });
  return ranges;
}

export function bookedLabel(b: Booking) {
  return SHOW_NAMES ? `Booked · ${displayName(b)}` : "Booked";
}
