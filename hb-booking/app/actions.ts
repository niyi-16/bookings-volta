"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { pool } from "@/lib/db";
import { getMachine, getMember, getMemberSignoffs, getOpeningHours, getSignoffTypes } from "@/lib/data";
import { MEMBER_COOKIE, currentMember } from "@/lib/session";
import { isDate, shopNow, upcomingOpenDays, weekday } from "@/lib/time";

function str(form: FormData, key: string) {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function int(form: FormData, key: string) {
  const n = Number(str(form, key));
  return Number.isInteger(n) ? n : NaN;
}

/** Only allow redirects back into this app. */
function safeNext(value: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/m";
}

// ---------- Members ----------

export async function chooseMember(form: FormData) {
  const member = await getMember(int(form, "memberId"));
  if (!member) redirect("/m/login?error=missing");
  (await cookies()).set(MEMBER_COOKIE, String(member.id), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 180,
  });
  redirect(safeNext(str(form, "next")));
}

export async function forgetMember() {
  (await cookies()).delete(MEMBER_COOKIE);
  redirect("/m/login");
}

// ---------- Bookings ----------

export async function createBooking(form: FormData) {
  const member = await currentMember();
  if (!member) redirect("/m/login");

  const machineId = str(form, "machine");
  const date = str(form, "date");
  const start = int(form, "start");
  const hours = int(form, "hours");
  const back = `/m/machines/${encodeURIComponent(machineId)}?day=${encodeURIComponent(date)}`;

  const machine = await getMachine(machineId);
  if (!machine) redirect("/m");
  const opening = await getOpeningHours();
  const now = shopNow();
  const open = isDate(date) ? opening[weekday(date)] : undefined;

  if (!open || !upcomingOpenDays(opening, 6, now).includes(date)) redirect(`${back}&error=day`);
  if (!(hours >= 1 && hours <= machine.max_hours)) redirect(`${back}&error=length`);
  if (!(start >= open.open && start + hours <= open.close)) redirect(`${back}&error=hours`);
  if (date === now.date && start <= now.hour) redirect(`${back}&error=past`);
  if (machine.signoff_type && !(await getMemberSignoffs(member.id)).has(machine.signoff_type)) {
    redirect(`${back}&error=signoff`);
  }

  let bookingId: number | null = null;
  try {
    const res = await pool.query<{ id: number }>(
      `insert into bookings (machine_id, member_id, booking_date, start_hour, end_hour)
       values ($1, $2, $3, $4, $5) returning id`,
      [machine.id, member.id, date, start, start + hours],
    );
    bookingId = res.rows[0].id;
  } catch (err) {
    // 23P01 = exclusion violation: someone else booked an overlapping slot first.
    if ((err as { code?: string }).code !== "23P01") throw err;
  }
  if (!bookingId) redirect(`${back}&error=taken`);
  redirect(`/m/bookings/${bookingId}?new=1`);
}

export async function cancelBooking(form: FormData) {
  const member = await currentMember();
  if (!member) redirect("/m/login");
  await pool.query(
    "update bookings set cancelled_at = now() where id = $1 and member_id = $2 and cancelled_at is null",
    [int(form, "bookingId"), member.id],
  );
  redirect("/m?cancelled=1");
}

// ---------- Staff: sign-offs ----------
// NOTE: the staff page has no login yet. Anyone with the link can add sign-offs.

export async function addSignoff(form: FormData) {
  const memberId = int(form, "memberId");
  const type = str(form, "type");
  const by = str(form, "signedOffBy").slice(0, 60) || "Walt";
  const trainedOn = str(form, "trainedOn");
  const member = await getMember(memberId);
  const types = await getSignoffTypes();
  if (!member || !types.some((t) => t.id === type)) redirect(`/s?member=${memberId}&error=invalid`);

  const res = await pool.query(
    `insert into signoffs (member_id, signoff_type, signed_off_by, trained_on, source)
     values ($1, $2, $3, $4, 'app') on conflict (member_id, signoff_type) do nothing`,
    [member.id, type, by, isDate(trainedOn) ? trainedOn : null],
  );
  redirect(`/s?added=${res.rowCount ? "1" : "exists"}`);
}

export async function removeSignoff(form: FormData) {
  await pool.query("delete from signoffs where id = $1 and source = 'app'", [int(form, "signoffId")]);
  redirect("/s?removed=1");
}

export async function addMember(form: FormData) {
  const first = str(form, "firstName").slice(0, 60);
  const last = str(form, "lastName").slice(0, 60);
  if (!first || !last) redirect("/s?error=name");
  const res = await pool.query<{ id: number }>(
    "insert into members (first_name, last_name) values ($1, $2) returning id",
    [first, last],
  );
  redirect(`/s?member=${res.rows[0].id}`);
}
