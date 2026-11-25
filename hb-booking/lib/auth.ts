import "server-only";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { query } from "./db";
import { sendCodeEmail, type CodePurpose } from "./mail";

const SESSION_COOKIE = "hb_session";
const SESSION_DAYS = 60;
const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const RESEND_SECONDS = 60;

export type Account = {
  id: number;
  first_name: string;
  last_name: string;
  email: string | null;
  status: "unverified" | "pending" | "active" | "rejected";
  is_staff: boolean;
};

const ACCOUNT_COLS = "m.id, m.first_name, m.last_name, m.email, m.status, m.is_staff";

function hash(value: string) {
  return createHash("sha256")
    .update(`${process.env.AUTH_SECRET ?? ""}:${value}`)
    .digest("hex");
}

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

export async function findAccountByEmail(email: string) {
  const rows = await query<Account>(`select ${ACCOUNT_COLS} from members m where lower(m.email) = $1`, [
    normalizeEmail(email),
  ]);
  return rows[0] ?? null;
}

// ---------- One-time codes ----------

export async function issueCode(email: string, purpose: CodePurpose): Promise<"sent" | "wait"> {
  const e = normalizeEmail(email);
  const recent = await query<{ n: number }>(
    `select count(*)::int as n from login_codes
     where lower(email) = $1 and created_at > now() - make_interval(secs => $2)`,
    [e, RESEND_SECONDS],
  );
  if (recent[0].n > 0) return "wait";

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  // A new code replaces any older unused ones.
  await query("update login_codes set used_at = now() where lower(email) = $1 and used_at is null", [e]);
  await query(
    `insert into login_codes (email, code_hash, expires_at)
     values ($1, $2, now() + make_interval(mins => $3))`,
    [e, hash(`${e}:${code}`), CODE_MINUTES],
  );
  await sendCodeEmail(e, code, purpose);
  return "sent";
}

export async function checkCode(email: string, code: string): Promise<"ok" | "wrong" | "expired" | "locked"> {
  const e = normalizeEmail(email);
  const rows = await query<{ id: number; code_hash: string; attempts: number }>(
    `select id, code_hash, attempts from login_codes
     where lower(email) = $1 and used_at is null and expires_at > now()
     order by created_at desc limit 1`,
    [e],
  );
  const row = rows[0];
  if (!row) return "expired";
  if (row.attempts >= MAX_ATTEMPTS) return "locked";
  await query("update login_codes set attempts = attempts + 1 where id = $1", [row.id]);

  const given = Buffer.from(hash(`${e}:${code.replace(/\s/g, "")}`));
  const stored = Buffer.from(row.code_hash);
  if (given.length !== stored.length || !timingSafeEqual(given, stored)) {
    return row.attempts + 1 >= MAX_ATTEMPTS ? "locked" : "wrong";
  }
  await query("update login_codes set used_at = now() where id = $1", [row.id]);
  return "ok";
}

// ---------- Sessions ----------

export async function startSession(memberId: number) {
  const token = randomBytes(32).toString("base64url");
  await query(
    `insert into sessions (token_hash, member_id, expires_at)
     values ($1, $2, now() + make_interval(days => $3))`,
    [hash(token), memberId, SESSION_DAYS],
  );
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await query("delete from sessions where token_hash = $1", [hash(token)]);
  store.delete(SESSION_COOKIE);
}

/** The logged-in, active member for this request, or null. */
export const currentMember = cache(async (): Promise<Account | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await query<Account>(
    `select ${ACCOUNT_COLS} from sessions s join members m on m.id = s.member_id
     where s.token_hash = $1 and s.expires_at > now() and m.status = 'active'`,
    [hash(token)],
  );
  return rows[0] ?? null;
});

export async function requireMember(next: string) {
  const member = await currentMember();
  if (!member) redirect(`/m/login?next=${encodeURIComponent(next)}`);
  return member;
}

export async function requireStaff(next = "/s") {
  const member = await currentMember();
  if (!member) redirect(`/m/login?next=${encodeURIComponent(next)}`);
  if (!member.is_staff) redirect("/m?error=staff");
  return member;
}
