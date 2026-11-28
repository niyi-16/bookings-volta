import "server-only";
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { query } from "./db";
import { can, type Permission, type Role } from "./roles";

// Members sign in with their member number and a 4-digit PIN. No email is stored or sent.
// A 4-digit PIN is only safe with a lock: 5 wrong tries locks the account for 15 minutes.

const SESSION_COOKIE = "hb_session";
const LONG_SESSION_DAYS = 90; // "Keep me signed in on this phone"
const SHORT_SESSION_HOURS = 12;
const MAX_PIN_TRIES = 5;
const LOCK_MINUTES = 15;
const SETUP_CODE_DAYS = 7;
const SETUP_CODE_TRIES = 5;
// No 0/O or 1/I/L, so a code read out loud or written on a card can't be mistyped.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export type Account = {
  id: number;
  first_name: string;
  last_name: string;
  member_no: string | null;
  is_youth: boolean;
  status: "unverified" | "pending" | "active" | "rejected" | "lapsed";
  is_staff: boolean;
  role: Role | null;
};

const ACCOUNT_COLS =
  "m.id, m.first_name, m.last_name, m.member_no, m.is_youth, m.status, (m.role is not null) as is_staff, m.role";

function hash(value: string) {
  return createHash("sha256")
    .update(`${process.env.AUTH_SECRET ?? ""}:${value}`)
    .digest("hex");
}

function scryptKey(pin: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(pin, salt, 32, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export function normalizeMemberNo(value: string) {
  return value.replace(/\s/g, "");
}

export function isMemberNo(value: string) {
  return /^[0-9A-Za-z-]{1,12}$/.test(value);
}

export function isEmail(value: string) {
  return value.length <= 200 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);
}

/** What a member types to sign in: their member number or their email address. */
export function normalizeLogin(value: string) {
  const v = value.trim();
  return v.includes("@") ? v.toLowerCase() : normalizeMemberNo(v);
}

export function isLogin(value: string) {
  return value.includes("@") ? isEmail(value) : isMemberNo(value);
}

/** SQL to find a member by what they typed. The column comes from a fixed pair, never from input. */
function loginWhere(login: string) {
  return login.includes("@") ? "lower(m.email) = $1" : "m.member_no = $1";
}

export function isPin(value: string) {
  return /^\d{4}$/.test(value);
}

/** PINs anyone would try first. */
export function isWeakPin(pin: string) {
  return /^(\d)\1{3}$/.test(pin) || ["1234", "4321", "0123", "2580"].includes(pin);
}

export function normalizeCode(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export async function hashPin(pin: string) {
  const salt = randomBytes(16);
  const key = await scryptKey(pin, salt);
  return `scrypt$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

async function pinMatches(pin: string, stored: string) {
  const [kind, salt, key] = stored.split("$");
  if (kind !== "scrypt" || !salt || !key) return false;
  const given = await scryptKey(pin, Buffer.from(salt, "base64url"));
  const expected = Buffer.from(key, "base64url");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Finds a member by member number or email. Two members sharing an email can't sign in by email. */
export async function findAccount(login: string) {
  const key = normalizeLogin(login);
  const rows = await query<Account>(`select ${ACCOUNT_COLS} from members m where ${loginWhere(key)} limit 2`, [key]);
  return rows.length === 1 ? rows[0] : null;
}

// ---------- PIN sign-in ----------

export type PinResult =
  | { ok: true; account: Account }
  | { ok: false; reason: "wrong" | "locked" | "no-pin" | "inactive" };

/** Checks a PIN for a member found by member number or email (or by id, for "change PIN"). */
export async function checkPin(login: string | { id: number }, pin: string): Promise<PinResult> {
  const byId = typeof login !== "string";
  const key = byId ? login.id : normalizeLogin(login);
  const rows = await query<Account & { pin_hash: string | null; locked: boolean }>(
    `select ${ACCOUNT_COLS}, m.pin_hash, coalesce(m.pin_locked_until > now(), false) as locked
     from members m where ${byId ? "m.id = $1" : loginWhere(key as string)} limit 2`,
    [key],
  );
  // An unknown number or email gets the same answer as a wrong PIN, so they can't be fished for.
  // An email shared by two members can't be used to sign in (they use their member number).
  const row = rows.length === 1 ? rows[0] : null;
  if (!row) return { ok: false, reason: "wrong" };
  if (row.status !== "active") return { ok: false, reason: "inactive" };
  if (row.locked) return { ok: false, reason: "locked" };
  if (!row.pin_hash) return { ok: false, reason: "no-pin" };

  if (!(await pinMatches(pin, row.pin_hash))) {
    return { ok: false, reason: (await countFailure(row.id)) ? "locked" : "wrong" };
  }
  await query("update members set pin_failures = 0, pin_locked_until = null where id = $1", [row.id]);
  const account: Account = {
    id: row.id,
    first_name: row.first_name,
    last_name: row.last_name,
    member_no: row.member_no,
    is_youth: row.is_youth,
    status: row.status,
    is_staff: row.is_staff,
    role: row.role,
  };
  return { ok: true, account };
}

/** One more wrong try. The 5th locks the account for 15 minutes. Returns whether it's now locked. */
async function countFailure(memberId: number) {
  // Both CASEs read the old pin_failures, so the 5th wrong try locks and resets the count.
  const res = await query<{ locked: boolean }>(
    `update members set
       pin_failures = case when pin_failures + 1 >= $2 then 0 else pin_failures + 1 end,
       pin_locked_until = case when pin_failures + 1 >= $2 then now() + make_interval(mins => $3) else pin_locked_until end
     where id = $1
     returning coalesce(pin_locked_until > now(), false) as locked`,
    [memberId, MAX_PIN_TRIES, LOCK_MINUTES],
  );
  return res[0]?.locked ?? false;
}

/** Sets a new PIN and signs the member out everywhere else (keeping this browser if asked). */
export async function setPin(memberId: number, pin: string, keepThisSession = false) {
  await query("update members set pin_hash = $2, pin_failures = 0, pin_locked_until = null where id = $1", [
    memberId,
    await hashPin(pin),
  ]);
  const token = keepThisSession ? (await cookies()).get(SESSION_COOKIE)?.value : undefined;
  await query("delete from sessions where member_id = $1 and token_hash is distinct from $2", [
    memberId,
    token ? hash(token) : null,
  ]);
}

/**
 * First PIN without a setup code: the member proves who they are with their member number
 * plus the email the shop has on file (emails are never shown on any page). Only works while
 * the account has no PIN, so knowing someone's email can't take over an account in use.
 * Wrong emails count towards the same 5-try lock as wrong PINs.
 */
export async function claimFirstPin(
  memberNo: string,
  email: string,
): Promise<{ ok: true; account: Account } | { ok: false; reason: "wrong" | "locked" | "has-pin" | "inactive" }> {
  const rows = await query<Account & { email: string | null; has_pin: boolean; locked: boolean }>(
    `select ${ACCOUNT_COLS}, lower(m.email) as email, (m.pin_hash is not null) as has_pin,
            coalesce(m.pin_locked_until > now(), false) as locked
     from members m where m.member_no = $1`,
    [normalizeMemberNo(memberNo)],
  );
  const row = rows[0];
  if (!row) return { ok: false, reason: "wrong" };
  if (row.locked) return { ok: false, reason: "locked" };
  const given = Buffer.from(hash(`email:${email.trim().toLowerCase()}`));
  const stored = Buffer.from(hash(`email:${row.email ?? ""}`));
  if (!row.email || !timingSafeEqual(given, stored)) {
    return { ok: false, reason: (await countFailure(row.id)) ? "locked" : "wrong" };
  }
  if (row.status !== "active") return { ok: false, reason: "inactive" };
  if (row.has_pin) return { ok: false, reason: "has-pin" };
  const account: Account = {
    id: row.id,
    first_name: row.first_name,
    last_name: row.last_name,
    member_no: row.member_no,
    is_youth: row.is_youth,
    status: row.status,
    is_staff: row.is_staff,
    role: row.role,
  };
  return { ok: true, account };
}

// ---------- Setup codes (first PIN, or a forgotten one) ----------

/** A new one-time code for this member. Any older unused code stops working. */
export async function createSetupCode(memberId: number) {
  const code = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
  await query("update setup_codes set used_at = now() where member_id = $1 and used_at is null", [memberId]);
  await query(
    `insert into setup_codes (member_id, code_hash, expires_at)
     values ($1, $2, now() + make_interval(days => $3))`,
    [memberId, hash(`setup:${memberId}:${code}`), SETUP_CODE_DAYS],
  );
  return code;
}

export async function redeemSetupCode(memberId: number, code: string): Promise<"ok" | "wrong" | "locked"> {
  const rows = await query<{ id: number; code_hash: string; attempts: number }>(
    `select id, code_hash, attempts from setup_codes
     where member_id = $1 and used_at is null and expires_at > now()
     order by created_at desc limit 1`,
    [memberId],
  );
  const row = rows[0];
  if (!row) return "wrong";
  if (row.attempts >= SETUP_CODE_TRIES) return "locked";
  await query("update setup_codes set attempts = attempts + 1 where id = $1", [row.id]);

  const given = Buffer.from(hash(`setup:${memberId}:${normalizeCode(code)}`));
  const stored = Buffer.from(row.code_hash);
  if (given.length !== stored.length || !timingSafeEqual(given, stored)) {
    return row.attempts + 1 >= SETUP_CODE_TRIES ? "locked" : "wrong";
  }
  await query("update setup_codes set used_at = now() where id = $1", [row.id]);
  return "ok";
}

// ---------- Sessions ----------

export async function startSession(memberId: number, remember: boolean) {
  const token = randomBytes(32).toString("base64url");
  const hours = remember ? LONG_SESSION_DAYS * 24 : SHORT_SESSION_HOURS;
  await query(
    `insert into sessions (token_hash, member_id, expires_at)
     values ($1, $2, now() + make_interval(hours => $3))`,
    [hash(token), memberId, hours],
  );
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    // Without maxAge the cookie ends when the browser closes (shared computers).
    ...(remember ? { maxAge: hours * 60 * 60 } : {}),
  });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await query("delete from sessions where token_hash = $1", [hash(token)]);
  store.delete(SESSION_COOKIE);
}

/** The signed-in, active member for this request, or null. */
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

/** A signed-in staff member whose role allows `permission`; anyone else is sent away. */
export async function requireStaff(next = "/s", permission: Permission = "signoffs") {
  const member = await currentMember();
  if (!member) redirect(`/m/login?next=${encodeURIComponent(next)}`);
  if (!member.is_staff) redirect("/m?error=staff");
  if (!can(member.role, permission)) redirect("/s?error=role");
  return member;
}

/** The demo member shown on the sign-in page, if DEMO_MEMBER_NO and DEMO_PIN are set. */
export function demoLogin() {
  const memberNo = process.env.DEMO_MEMBER_NO?.trim();
  const pin = process.env.DEMO_PIN?.trim();
  return memberNo && pin ? { memberNo, pin } : null;
}
