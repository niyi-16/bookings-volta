import "server-only";
import { cookies } from "next/headers";
import { getMember } from "./data";

// Prototype identity: the member picks their name once and it is remembered in a cookie.
// This is NOT authentication. Anyone can pick any name. Replace before real use.
export const MEMBER_COOKIE = "hb_member";

export async function currentMember() {
  const raw = (await cookies()).get(MEMBER_COOKIE)?.value;
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) return null;
  return getMember(id);
}
