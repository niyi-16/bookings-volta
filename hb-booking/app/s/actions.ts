"use server";

import { redirect } from "next/navigation";
import { isEmail, normalizeEmail, requireStaff } from "@/lib/auth";
import { pool } from "@/lib/db";
import { getMember, getSignoffTypes } from "@/lib/data";
import { int, qs, str } from "@/lib/forms";
import { isDate } from "@/lib/time";

// Every action here checks for a staff session first: Server Actions can be
// called with a direct POST, so the page being staff-only is not enough.

// ---------- Sign-offs ----------

export async function addSignoff(form: FormData) {
  await requireStaff();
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
  await requireStaff();
  await pool.query("delete from signoffs where id = $1 and source = 'app'", [int(form, "signoffId")]);
  redirect("/s?removed=1");
}

// ---------- Members ----------

/** Staff registration: a new member, or an email added to someone already on the list. Active right away. */
export async function registerMember(form: FormData) {
  await requireStaff("/s/members");
  const memberId = int(form, "memberId");
  const first = str(form, "firstName").slice(0, 60);
  const last = str(form, "lastName").slice(0, 60);
  const email = normalizeEmail(str(form, "email"));
  const back = (error: string) => `/s/members${qs({ error, member: memberId || undefined, first, last, email })}`;
  if (!isEmail(email)) redirect(back("email"));

  try {
    if (memberId) {
      const res = await pool.query(
        `update members set email = $2, status = 'active' where id = $1 and email is null`,
        [memberId, email],
      );
      if (!res.rowCount) redirect(back("has-email"));
    } else {
      if (!first || !last) redirect(back("name"));
      await pool.query(
        "insert into members (first_name, last_name, email, status) values ($1, $2, $3, 'active')",
        [first, last, email],
      );
    }
  } catch (err) {
    if ((err as { code?: string }).code === "23505") redirect(back("email-taken")); // unique email
    throw err;
  }
  redirect(`/s/members${qs({ registered: email })}`);
}

/**
 * Approve a self sign-up. With `matchId`, the sign-up is the same person as a member
 * already on the list (e.g. imported from the binder with their sign-offs), so the
 * email moves onto that record and the duplicate sign-up row is removed.
 */
export async function approveMember(form: FormData) {
  await requireStaff("/s/members");
  const pendingId = int(form, "pendingId");
  const matchId = int(form, "matchId");
  const client = await pool.connect();
  try {
    await client.query("begin");
    const pending = await client.query<{ email: string }>(
      "select email from members where id = $1 and status = 'pending' for update",
      [pendingId],
    );
    if (!pending.rowCount) {
      await client.query("rollback");
      redirect("/s/members?error=gone");
    }
    if (matchId) {
      await client.query("delete from members where id = $1", [pendingId]);
      const res = await client.query(
        `update members set email = $2, email_verified_at = now(), status = 'active'
         where id = $1 and email is null`,
        [matchId, pending.rows[0].email],
      );
      if (!res.rowCount) {
        await client.query("rollback");
        redirect("/s/members?error=has-email");
      }
    } else {
      await client.query("update members set status = 'active' where id = $1", [pendingId]);
    }
    await client.query("commit");
  } catch (err) {
    await client.query("rollback").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  redirect("/s/members?approved=1");
}

export async function rejectMember(form: FormData) {
  await requireStaff("/s/members");
  await pool.query("update members set status = 'rejected' where id = $1 and status = 'pending'", [
    int(form, "pendingId"),
  ]);
  redirect("/s/members?rejected=1");
}
