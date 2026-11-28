"use server";

import { redirect } from "next/navigation";
import {
  checkPin,
  claimFirstPin,
  currentMember,
  endSession,
  findAccount,
  isEmail,
  isLogin,
  isMemberNo,
  isPin,
  isWeakPin,
  normalizeCode,
  normalizeLogin,
  normalizeMemberNo,
  setPin,
  startSession,
  redeemSetupCode,
} from "@/lib/auth";
import { pool } from "@/lib/db";
import { placeBooking } from "@/lib/booking";
import { getMachine, getMemberSignoffs } from "@/lib/data";
import { allRulesTicked, bookingRules } from "@/lib/rules";
import { getTrainingTypes, joinRefusal } from "@/lib/training";
import { int, qs, safeNext, str } from "@/lib/forms";

// ---------- Sign in with member number or email + PIN ----------

export async function signIn(form: FormData) {
  const login = normalizeLogin(str(form, "memberNo"));
  const pin = str(form, "pin");
  const next = safeNext(str(form, "next"));
  const remember = str(form, "remember") === "on";
  // Only a member number is carried back into the form: an email in the URL would land in browser history.
  const back = (error: string) => `/m/login${qs({ error, no: login.includes("@") ? "" : login, next })}`;
  if (!isLogin(login) || !isPin(pin)) redirect(back("format"));

  const result = await checkPin(login, pin);
  if (!result.ok) {
    const no = login.includes("@") ? "" : login;
    if (result.reason === "no-pin") redirect(`/m/setup${qs({ no, next, notice: "no-pin" })}`);
    redirect(back(result.reason));
  }
  await startSession(result.account.id, remember);
  redirect(next);
}

/** First time, or after a forgotten PIN: a setup code from staff lets the member pick a PIN. */
export async function setupPin(form: FormData) {
  const login = normalizeLogin(str(form, "memberNo"));
  const code = normalizeCode(str(form, "code"));
  const pin = str(form, "pin");
  const next = safeNext(str(form, "next"));
  const back = (error: string) =>
    `/m/setup${qs({ error, no: login.includes("@") ? "" : login, next, way: "code" })}`;
  if (!isLogin(login) || code.length !== 6) redirect(back("code"));
  if (!isPin(pin)) redirect(back("pin"));
  if (pin !== str(form, "pin2")) redirect(back("match"));
  if (isWeakPin(pin)) redirect(back("weak"));

  const account = await findAccount(login);
  if (!account || account.status !== "active") redirect(back("code"));
  const used = await redeemSetupCode(account.id, code);
  if (used !== "ok") redirect(back(used === "locked" ? "locked" : "code"));

  await setPin(account.id, pin);
  await startSession(account.id, true);
  redirect(next);
}

/** First PIN without a setup code: member number + the email on file. Only while no PIN is set. */
export async function firstPin(form: FormData) {
  const memberNo = normalizeMemberNo(str(form, "memberNo"));
  const email = str(form, "email").trim().toLowerCase();
  const pin = str(form, "pin");
  const next = safeNext(str(form, "next"));
  const back = (error: string) => `/m/setup${qs({ error, no: memberNo, next })}`;
  if (!isMemberNo(memberNo) || !isEmail(email)) redirect(back("email"));
  if (!isPin(pin)) redirect(back("pin"));
  if (pin !== str(form, "pin2")) redirect(back("match"));
  if (isWeakPin(pin)) redirect(back("weak"));

  const result = await claimFirstPin(memberNo, email);
  if (!result.ok) redirect(back(result.reason === "wrong" ? "email" : result.reason));
  await setPin(result.account.id, pin);
  await startSession(result.account.id, true);
  redirect(next);
}

/** A signed-in member changes their PIN. Needs the current one; other devices are signed out. */
export async function changePin(form: FormData) {
  const member = await currentMember();
  if (!member) redirect("/m/login");
  const back = (key: string) => `/m/login${qs({ pin: key })}`;
  const pin = str(form, "pin");
  if (!isPin(pin)) redirect(back("format"));
  if (pin !== str(form, "pin2")) redirect(back("match"));
  if (isWeakPin(pin)) redirect(back("weak"));
  const current = await checkPin({ id: member.id }, str(form, "current"));
  if (!current.ok) redirect(back(current.reason === "locked" ? "locked" : "wrong"));
  await setPin(member.id, pin, true);
  redirect(back("changed"));
}

export async function logout() {
  await endSession();
  redirect("/m/login?notice=out");
}

// ---------- Bookings ----------

export async function createBooking(form: FormData) {
  const member = await currentMember();
  if (!member) redirect("/m/login");

  const machineId = str(form, "machine");
  const date = str(form, "date");
  const back = `/m/machines/${encodeURIComponent(machineId)}?day=${encodeURIComponent(date)}`;
  const start = int(form, "start");
  const hours = int(form, "hours");
  const machine = await getMachine(machineId);
  if (!machine) redirect("/m");
  // The confirm page makes them tick each rule. Check again here so it can't be skipped.
  if (!allRulesTicked(bookingRules(machine, start, hours), form)) {
    redirect(`/m/machines/${encodeURIComponent(machineId)}/confirm${qs({ day: date, start: String(start), hours: String(hours), error: "rules" })}`);
  }
  const res = await placeBooking({ member, machineId, date, start, hours });
  if ("error" in res) redirect(res.error === "machine" ? "/m" : `${back}&error=${res.error}`);
  redirect(`/m/bookings/${res.id}?new=1`);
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

// ---------- Training waiting list ----------

/** A member puts themselves on the waiting list for Walt's training on one machine. */
export async function joinWaitlist(form: FormData) {
  const member = await currentMember();
  if (!member) redirect("/m/login?next=/m/training");
  const typeId = str(form, "type");
  const back = (key: string, value: string) => `/m/training${qs({ [key]: value, type: typeId })}`;

  const [types, signoffs, onList] = await Promise.all([
    getTrainingTypes(),
    getMemberSignoffs(member.id),
    pool.query("select 1 from waitlist where member_id = $1 and signoff_type = $2 and removed_at is null", [member.id, typeId]),
  ]);
  const refusal = joinRefusal(types.find((t) => t.id === typeId), member, signoffs, (onList.rowCount ?? 0) > 0);
  if (refusal) redirect(back("error", refusal));

  // If Theo's spreadsheet already had them under this name, take over that row so they keep their place.
  const claimed = await pool.query(
    `update waitlist set member_id = $1, name = ''
     where id = (
       select id from waitlist
       where member_id is null and removed_at is null and signoff_type = $2
         and lower(regexp_replace(name, '\s+', ' ', 'g')) = lower($3)
       order by added_on, id limit 1
     )`,
    [member.id, typeId, `${member.first_name} ${member.last_name}`.trim()],
  );
  if (!claimed.rowCount) {
    try {
      await pool.query("insert into waitlist (member_id, signoff_type, source) values ($1, $2, 'app')", [member.id, typeId]);
    } catch (err) {
      if ((err as { code?: string }).code !== "23505") throw err; // joined twice at once
    }
  }
  redirect(back("joined", claimed.rowCount ? "kept" : "1"));
}

/** A member takes themselves off a waiting list. */
export async function leaveWaitlist(form: FormData) {
  const member = await currentMember();
  if (!member) redirect("/m/login?next=/m/training");
  await pool.query(
    "update waitlist set removed_at = now(), removed_why = 'left' where id = $1 and member_id = $2 and removed_at is null",
    [int(form, "entryId"), member.id],
  );
  redirect("/m/training?left=1");
}
