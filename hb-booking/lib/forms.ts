export function str(form: FormData, key: string) {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function int(form: FormData, key: string) {
  const n = Number(str(form, key));
  return Number.isInteger(n) ? n : NaN;
}

/** Only allow redirects back into this app. */
export function safeNext(value: string | undefined | null, fallback = "/m") {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : fallback;
}

export function qs(params: Record<string, string | number | undefined | null>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") s.set(k, String(v));
  const out = s.toString();
  return out ? `?${out}` : "";
}

/** What the staff "make setup code" form shows after it runs. */
export type SetupCodeState = { code?: string; memberNo?: string; name?: string; error?: string };
