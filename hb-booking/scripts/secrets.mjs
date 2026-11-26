// Matches lib/auth.ts, so the scripts can make setup codes and PINs the app accepts.
import { createHash, randomBytes, randomInt, scryptSync } from "node:crypto";

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function hashPin(pin) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64url")}$${scryptSync(pin, salt, 32).toString("base64url")}`;
}

/** Makes a setup code for a member (any older unused one stops working) and returns it. */
export async function makeSetupCode(client, memberId) {
  const code = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
  const codeHash = createHash("sha256")
    .update(`${process.env.AUTH_SECRET ?? ""}:setup:${memberId}:${code}`)
    .digest("hex");
  await client.query("update setup_codes set used_at = now() where member_id = $1 and used_at is null", [memberId]);
  await client.query(
    "insert into setup_codes (member_id, code_hash, expires_at) values ($1, $2, now() + interval '7 days')",
    [memberId, codeHash],
  );
  return code;
}
