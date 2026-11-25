"use server";

import { redirect } from "next/navigation";
import {
  checkCode,
  currentMember,
  endSession,
  findAccountByEmail,
  isEmail,
  issueCode,
  normalizeEmail,
  startSession,
} from "@/lib/auth";
import { pool, query } from "@/lib/db";
import { getMachine, getMemberSignoffs, getOpeningHours } from "@/lib/data";
import { int, qs, safeNext, str } from "@/lib/forms";
import { isDate, shopNow, upcomingOpenDays, weekday } from "@/lib/time";

// ---------- Log in with an emailed code ----------

export async function requestLogin(form: FormData) {
  const email = normalizeEmail(str(form, "email"));
  const next = safeNext(str(form, "next"));
  if (!isEmail(email)) redirect(`/m/login${qs({ error: "email", email, next })}`);

  const account = await findAccountByEmail(email);
  if (!account) redirect(`/m/login${qs({ error: "unknown", email, next })}`);
  if (account.status === "pending") redirect(`/m/login${qs({ error: "pending", email, next })}`);
  if (account.status === "rejected") redirect(`/m/login${qs({ error: "rejected", email, next })}`);

  const purpose = account.status === "unverified" ? "join" : "login";
  const sent = await issueCode(email, purpose);
  redirect(`/m/verify${qs({ email, next, notice: sent === "wait" ? "wait" : undefined })}`);
}

export async function resendCode(form: FormData) {
  const email = normalizeEmail(str(form, "email"));
  const next = safeNext(str(form, "next"));
  const account = isEmail(email) ? await findAccountByEmail(email) : null;
  if (!account || (account.status !== "active" && account.status !== "unverified")) {
    redirect(`/m/login${qs({ email, next })}`);
  }
  const sent = await issueCode(email, account.status === "unverified" ? "join" : "login");
  redirect(`/m/verify${qs({ email, next, notice: sent === "wait" ? "wait" : "sent" })}`);
}

export async function verifyCode(form: FormData) {
  const email = normalizeEmail(str(form, "email"));
  const next = safeNext(str(form, "next"));
  const result = await checkCode(email, str(form, "code"));
  if (result !== "ok") redirect(`/m/verify${qs({ email, next, error: result })}`);

  const account = await findAccountByEmail(email);
  if (!account) redirect(`/m/login${qs({ error: "unknown", email })}`);

  if (account.status === "unverified") {
    // Self sign-up: email confirmed, now it waits for a staff member to approve it.
    await query("update members set status = 'pending', email_verified_at = now() where id = $1", [account.id]);
    redirect("/m/join?done=1");
  }
  if (account.status !== "active") redirect(`/m/login${qs({ error: account.status, email })}`);

  await query("update members set email_verified_at = coalesce(email_verified_at, now()) where id = $1", [account.id]);
  await startSession(account.id);
  redirect(next);
}

export async function logout() {
  await endSession();
  redirect("/m/login?notice=out");
}

// ---------- Self sign-up (needs staff approval) ----------

export async function join(form: FormData) {
  const first = str(form, "firstName").slice(0, 60);
  const last = str(form, "lastName").slice(0, 60);
  const email = normalizeEmail(str(form, "email"));
  const back = (error: string) => `/m/join${qs({ error, first, last, email })}`;
  if (!first || !last) redirect(back("name"));
  if (!isEmail(email)) redirect(back("email"));

  const existing = await findAccountByEmail(email);
  if (existing?.status === "active") redirect(`/m/login${qs({ email, notice: "exists" })}`);
  if (existing?.status === "pending") redirect(back("pending"));
  if (existing?.status === "rejected") redirect(back("rejected"));

  if (existing) {
    await query("update members set first_name = $2, last_name = $3 where id = $1", [existing.id, first, last]);
  } else {
    await query("insert into members (first_name, last_name, email, status) values ($1, $2, $3, 'unverified')", [
      first,
      last,
      email,
    ]);
  }
  const sent = await issueCode(email, "join");
  redirect(`/m/verify${qs({ email, notice: sent === "wait" ? "wait" : undefined })}`);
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
