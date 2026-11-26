"use server";

import { redirect } from "next/navigation";
import {
  checkPin,
  currentMember,
  endSession,
  findAccountByMemberNo,
  isMemberNo,
  isPin,
  isWeakPin,
  normalizeCode,
  normalizeMemberNo,
  setPin,
  startSession,
  redeemSetupCode,
} from "@/lib/auth";
import { pool } from "@/lib/db";
import { placeBooking } from "@/lib/booking";
import { getMemberSignoffs } from "@/lib/data";
import { getTrainingTypes, joinRefusal } from "@/lib/training";
import { int, qs, safeNext, str } from "@/lib/forms";

// ---------- Sign in with member number + PIN ----------

export async function signIn(form: FormData) {
  const memberNo = normalizeMemberNo(str(form, "memberNo"));
  const pin = str(form, "pin");
  const next = safeNext(str(form, "next"));
  const remember = str(form, "remember") === "on";
  const back = (error: string) => `/m/login${qs({ error, no: memberNo, next })}`;
  if (!isMemberNo(memberNo) || !isPin(pin)) redirect(back("format"));

  const result = await checkPin(memberNo, pin);
  if (!result.ok) {
    if (result.reason === "no-pin") redirect(`/m/setup${qs({ no: memberNo, next, notice: "no-pin" })}`);
    redirect(back(result.reason));
  }
  await startSession(result.account.id, remember);
  redirect(next);
}

/** First time, or after a forgotten PIN: a setup code from staff lets the member pick a PIN. */
export async function setupPin(form: FormData) {
  const memberNo = normalizeMemberNo(str(form, "memberNo"));
  const code = normalizeCode(str(form, "code"));
  const pin = str(form, "pin");
  const next = safeNext(str(form, "next"));
  const back = (error: string) => `/m/setup${qs({ error, no: memberNo, next })}`;
  if (!isMemberNo(memberNo) || code.length !== 6) redirect(back("code"));
  if (!isPin(pin)) redirect(back("pin"));
  if (pin !== str(form, "pin2")) redirect(back("match"));
  if (isWeakPin(pin)) redirect(back("weak"));

  const account = await findAccountByMemberNo(memberNo);
  if (!account || account.status !== "active") redirect(back("code"));
  const used = await redeemSetupCode(account.id, code);
  if (used !== "ok") redirect(back(used === "locked" ? "locked" : "code"));

  await setPin(account.id, pin);
  await startSession(account.id, true);
  redirect(next);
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
  const res = await placeBooking({ member, machineId, date, start: int(form, "start"), hours: int(form, "hours") });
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
