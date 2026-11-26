"use server";

import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { pool } from "@/lib/db";
import { int, qs, str } from "@/lib/forms";
import { getTrainingTypes, upcomingSessions } from "@/lib/training";

// Coordinators and admins run the waiting list. Every action checks that on the server.

/** Keep the table view after a button press, if that's what they were using. */
function viewOf(form: FormData) {
  return str(form, "view") === "table" ? "table" : undefined;
}

async function entryType(entryId: number) {
  const rows = await pool.query<{ signoff_type: string }>(
    "select signoff_type from waitlist where id = $1 and removed_at is null",
    [entryId],
  );
  return rows.rows[0]?.signoff_type ?? null;
}

/** Give someone a place at a Saturday session. */
export async function bookSession(form: FormData) {
  await requireStaff("/s/training", "members");
  const entryId = int(form, "entryId");
  const date = str(form, "date");
  const typeId = await entryType(entryId);
  const back = (extra: Record<string, string | number>) =>
    `/s/training${qs({ type: typeId, view: viewOf(form), ...extra })}`;
  const type = (await getTrainingTypes()).find((t) => t.id === typeId);
  if (!type) redirect(`/s/training${qs({ view: viewOf(form), error: "gone" })}`);
  // Only the sessions the page offers, so a typo or old form can't book a date Walt isn't training.
  if (!upcomingSessions(type, 3).includes(date)) redirect(back({ error: "date" }));
  const taken = await pool.query<{ n: number }>(
    "select count(*)::int n from waitlist where signoff_type = $1 and session_date = $2 and removed_at is null and id <> $3",
    [type.id, date, entryId],
  );
  if (taken.rows[0].n >= type.training_places) redirect(back({ error: "full" }));
  await pool.query("update waitlist set session_date = $2 where id = $1 and removed_at is null", [entryId, date]);
  redirect(back({ booked: entryId }));
}

/** Take someone's session place away (they can't come, or missed it). They keep their place on the list. */
export async function clearSession(form: FormData) {
  await requireStaff("/s/training", "members");
  const entryId = int(form, "entryId");
  const typeId = await entryType(entryId);
  await pool.query("update waitlist set session_date = null where id = $1", [entryId]);
  redirect(`/s/training${qs({ type: typeId, view: viewOf(form), cleared: 1 })}`);
}

/** Take someone off the list (gave up, left Harbourside, or a duplicate). */
export async function removeEntry(form: FormData) {
  await requireStaff("/s/training", "members");
  const entryId = int(form, "entryId");
  const typeId = await entryType(entryId);
  await pool.query(
    "update waitlist set removed_at = now(), removed_why = 'staff' where id = $1 and removed_at is null",
    [entryId],
  );
  redirect(`/s/training${qs({ type: typeId, view: viewOf(form), removed: 1 })}`);
}
