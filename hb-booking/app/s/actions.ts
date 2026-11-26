"use server";

import { redirect } from "next/navigation";
import { createSetupCode, isMemberNo, normalizeMemberNo, requireStaff } from "@/lib/auth";
import { placeBooking } from "@/lib/booking";
import { pool } from "@/lib/db";
import { getMember, getSignoffTypes } from "@/lib/data";
import { isRole } from "@/lib/roles";
import { int, qs, str, type SetupCodeState } from "@/lib/forms";
import { isDate } from "@/lib/time";

// Every action here checks for a staff session first: Server Actions can be
// called with a direct POST, so the page being staff-only is not enough.

// ---------- Sign-offs ----------

export async function addSignoff(form: FormData) {
  await requireStaff();
  const memberId = int(form, "memberId");
  const q = str(form, "q").slice(0, 60);
  const by = str(form, "signedOffBy").slice(0, 60) || "Walt";
  const trainedOn = str(form, "trainedOn");
  const back = (extra: Record<string, string | number>) => `/s${qs({ q, member: memberId, ...extra })}`;
  const member = await getMember(memberId);
  const types = await getSignoffTypes();
  const wanted = new Set(form.getAll("type").map(String));
  const picked = types.filter((t) => wanted.has(t.id));
  if (!member || picked.length === 0) redirect(back({ error: "invalid" }));
  // Youth members can't be signed off on the laser, CNC or saw until they're 18.
  if (member.is_youth && picked.some((t) => t.adults_only)) redirect(back({ error: "youth" }));

  const res = await pool.query(
    `insert into signoffs (member_id, signoff_type, signed_off_by, trained_on, source)
     select $1, unnest($2::text[]), $3, $4, 'app'
     on conflict (member_id, signoff_type) do nothing`,
    [member.id, picked.map((t) => t.id), by, isDate(trainedOn) ? trainedOn : null],
  );
  // Signed off now, so they come off the waiting list for those machines.
  await pool.query(
    `update waitlist set removed_at = now(), removed_why = 'trained'
     where member_id = $1 and signoff_type = any($2::text[]) and removed_at is null`,
    [member.id, picked.map((t) => t.id)],
  );
  redirect(back({ added: res.rowCount ?? 0 }));
}

export async function removeSignoff(form: FormData) {
  await requireStaff();
  await pool.query("delete from signoffs where id = $1 and source = 'app'", [int(form, "signoffId")]);
  redirect("/s?removed=1");
}

// ---------- Members ----------

/** Register a new member. Active right away; they pick a PIN with a setup code. */
export async function registerMember(form: FormData) {
  await requireStaff("/s/members", "members");
  const memberNo = normalizeMemberNo(str(form, "memberNo"));
  const first = str(form, "firstName").slice(0, 60);
  const last = str(form, "lastName").slice(0, 60);
  const youth = str(form, "youth") === "on";
  const back = (error: string) => `/s/members${qs({ error, no: memberNo, first, last })}`;
  if (!isMemberNo(memberNo)) redirect(back("number"));
  if (!first || !last) redirect(back("name"));

  let id: number | null = null;
  try {
    const res = await pool.query<{ id: number }>(
      "insert into members (first_name, last_name, member_no, is_youth, status) values ($1, $2, $3, $4, 'active') returning id",
      [first, last, memberNo, youth],
    );
    id = res.rows[0].id;
  } catch (err) {
    if ((err as { code?: string }).code !== "23505") throw err; // 23505 = member number already used
  }
  if (!id) redirect(back("number-taken"));
  redirect(`/s/members${qs({ member: id, registered: 1 })}`);
}

/** Set a member's number and youth flag (members imported from the binder have no number yet). */
export async function updateMember(form: FormData) {
  await requireStaff("/s/members", "members");
  const memberId = int(form, "memberId");
  const memberNo = normalizeMemberNo(str(form, "memberNo"));
  const youth = str(form, "youth") === "on";
  const back = (key: string) => `/s/members${qs({ member: memberId, [key]: 1 })}`;
  if (memberNo && !isMemberNo(memberNo)) redirect(back("bad-number"));

  try {
    await pool.query("update members set member_no = nullif($2, ''), is_youth = $3 where id = $1", [
      memberId,
      memberNo,
      youth,
    ]);
  } catch (err) {
    if ((err as { code?: string }).code === "23505") redirect(back("number-taken"));
    throw err;
  }
  redirect(back("saved"));
}

/** A one-time setup code so the member can pick a PIN (first time, or after forgetting it). */
export async function makeSetupCode(_prev: SetupCodeState, form: FormData): Promise<SetupCodeState> {
  await requireStaff("/s/members", "members");
  const member = await getMember(int(form, "memberId"));
  if (!member) return { error: "Pick a member first." };
  if (!member.member_no) return { error: "Add their member number first, so they can sign in with it." };
  const code = await createSetupCode(member.id);
  return { code, memberNo: member.member_no, name: member.first_name };
}

// ---------- Staff roles (admins only) ----------

/** Give a member a staff role, change it, or take it away (empty = ordinary member). */
export async function setRole(form: FormData) {
  const me = await requireStaff("/s/members", "roles");
  const memberId = int(form, "memberId");
  const role = str(form, "role");
  const back = (key: string) => `/s/members${qs({ member: memberId, [key]: 1 })}`;
  // You can't change your own role, so there is always at least one admin left.
  if (memberId === me.id) redirect(back("own-role"));
  if (role !== "" && !isRole(role)) redirect(back("bad-role"));

  await pool.query("update members set role = nullif($2, ''), is_staff = ($2 <> '') where id = $1", [memberId, role]);
  redirect(back("role-saved"));
}

// ---------- Booking for a member (phone requests) ----------

const BOOK_ERRORS = new Set(["machine", "day", "length", "hours", "past", "signoff", "youth", "taken"]);

/** Staff book a machine for a member who phoned or asked at the desk. Same rules as members booking themselves. */
export async function bookForMember(form: FormData) {
  const me = await requireStaff("/s/book", "book");
  const memberId = int(form, "memberId");
  const machineId = str(form, "machine");
  const date = str(form, "date");
  const q = str(form, "q").slice(0, 60);
  const back = (extra: Record<string, string | number>) =>
    `/s/book${qs({ q, member: memberId, machine: machineId, day: date, ...extra })}`;
  const member = await getMember(memberId);
  if (!member || member.status !== "active") redirect(back({ error: "member" }));
  const res = await placeBooking({
    member,
    machineId,
    date,
    start: int(form, "start"),
    hours: int(form, "hours"),
    bookedBy: me.id,
  });
  if ("error" in res) redirect(back({ error: BOOK_ERRORS.has(res.error) ? res.error : "invalid" }));
  redirect(`/s/book${qs({ q, member: memberId, booked: res.id })}`);
}

/** Staff cancel a member's upcoming booking (they phoned to say they can't come). */
export async function cancelForMember(form: FormData) {
  await requireStaff("/s/book", "book");
  const memberId = int(form, "memberId");
  const q = str(form, "q").slice(0, 60);
  await pool.query(
    "update bookings set cancelled_at = now() where id = $1 and member_id = $2 and cancelled_at is null",
    [int(form, "bookingId"), memberId],
  );
  redirect(`/s/book${qs({ q, member: memberId, cancelled: 1 })}`);
}
