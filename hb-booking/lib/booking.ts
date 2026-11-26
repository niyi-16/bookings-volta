import "server-only";
import { pool } from "./db";
import { canUse, getMachine, getMemberSignoffs, getOpeningHours } from "./data";
import { isDate, shopNow, upcomingOpenDays, weekday } from "./time";

export type BookingError = "machine" | "day" | "length" | "hours" | "past" | "signoff" | "youth" | "taken";

/**
 * Places a booking for a member after checking every shop rule. Members booking for
 * themselves and staff booking for a member who phoned in both go through here, so the
 * rules can't drift apart. `bookedBy` is the staff member's id when staff booked it.
 */
export async function placeBooking(opts: {
  member: { id: number; is_youth: boolean };
  machineId: string;
  date: string;
  start: number;
  hours: number;
  bookedBy?: number | null;
}): Promise<{ id: number } | { error: BookingError }> {
  const { member, date, start, hours } = opts;
  const machine = await getMachine(opts.machineId);
  if (!machine) return { error: "machine" };
  const opening = await getOpeningHours();
  const now = shopNow();
  const open = isDate(date) ? opening[weekday(date)] : undefined;

  if (!open || !upcomingOpenDays(opening, 6, now).includes(date)) return { error: "day" };
  if (!(Number.isInteger(hours) && hours >= 1 && hours <= machine.max_hours)) return { error: "length" };
  if (!(Number.isInteger(start) && start >= open.open && start + hours <= open.close)) return { error: "hours" };
  if (date === now.date && start <= now.hour) return { error: "past" };
  const allowed = canUse(machine, member, await getMemberSignoffs(member.id));
  if (!allowed.ok) return { error: allowed.why };

  try {
    const res = await pool.query<{ id: number }>(
      `insert into bookings (machine_id, member_id, booking_date, start_hour, end_hour, booked_by)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [machine.id, member.id, date, start, start + hours, opts.bookedBy ?? null],
    );
    return { id: res.rows[0].id };
  } catch (err) {
    // 23P01 = exclusion violation: someone else booked an overlapping slot first.
    if ((err as { code?: string }).code === "23P01") return { error: "taken" };
    throw err;
  }
}
