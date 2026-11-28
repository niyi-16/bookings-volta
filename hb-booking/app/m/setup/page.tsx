import Link from "next/link";
import { Suspense } from "react";
import { firstPin, setupPin } from "@/app/actions";
import { safeNext, qs } from "@/lib/forms";

export const metadata = { title: "Set up your PIN" };

const ERRORS: Record<string, string> = {
  email: "That member number and email don't match what the shop has. Check them, or call us at 902 401 9876.",
  "has-pin": "This account already has a PIN. Sign in with it, or call us at 902 401 9876 if you forgot it.",
  inactive: "This account isn't active. Please talk to Theo or Hannah at the shop.",
  code: "Those details and setup code don't match, or the code has expired. Call us at 902 401 9876 for a new one.",
  locked: "Too many wrong tries. Wait 15 minutes, or call us at 902 401 9876.",
  pin: "Your PIN must be 4 digits.",
  match: "The two PINs don't match. Type the same 4 digits twice.",
  weak: "Pick a PIN that's harder to guess than 1234 or 0000.",
};
const NOTICES: Record<string, string> = {
  "no-pin": "You haven't set up a PIN yet. Pick one below.",
};

export default function SetupPage(props: PageProps<"/m/setup">) {
  return (
    <main className="container page" style={{ maxWidth: 560 }}>
      <Suspense fallback={<div className="skeleton" style={{ height: 360 }} />}>
        <SetupContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

const pinProps = {
  type: "password",
  className: "input",
  required: true,
  inputMode: "numeric",
  autoComplete: "new-password",
  pattern: "[0-9]{4}",
  maxLength: 4,
} as const;

async function SetupContent({ searchParams }: { searchParams: PageProps<"/m/setup">["searchParams"] }) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const next = safeNext(one("next"));
  const error = ERRORS[one("error")];
  const notice = NOTICES[one("notice")];
  const withCode = one("way") === "code";
  const tab = (way: string) => `/m/setup${qs({ way, no: one("no"), next: next === "/m" ? "" : next })}`;

  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 className="page-title">Set up your PIN</h1>
        <p className="lede">Pick a 4-digit PIN. You&apos;ll use it with your member number or email to book.</p>
      </div>
      <nav className="pills" aria-label="How to set up your PIN">
        <Link href={tab("")} className="pill" aria-current={!withCode ? "true" : undefined} scroll={false}>First time</Link>
        <Link href={tab("code")} className="pill" aria-current={withCode ? "true" : undefined} scroll={false}>I have a setup code</Link>
      </nav>
      {notice && <p className="toast" role="status">{notice}</p>}
      {error && <p className="toast toast--warn" role="alert">{error}</p>}

      {withCode ? (
        <form action={setupPin} className="card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <input type="hidden" name="next" value={next} />
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            For a forgotten PIN. Theo or Hannah give you the code.
          </p>
          <div className="field">
            <label htmlFor="memberNo" className="label">Member number or email</label>
            <input id="memberNo" name="memberNo" className="input" required autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={200} defaultValue={one("no")} />
          </div>
          <div className="field">
            <label htmlFor="code" className="label">Setup code</label>
            <input
              id="code"
              name="code"
              className="input"
              required
              autoComplete="one-time-code"
              autoCapitalize="characters"
              maxLength={8}
              style={{ letterSpacing: "0.2em", textTransform: "uppercase" }}
            />
            <span style={{ fontSize: 14, color: "var(--text-muted)" }}>6 letters and numbers. It works once, for 7 days.</span>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="pin" className="label">New PIN</label>
              <input id="pin" name="pin" {...pinProps} />
            </div>
            <div className="field">
              <label htmlFor="pin2" className="label">Type it again</label>
              <input id="pin2" name="pin2" {...pinProps} />
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-lg">Save and sign in</button>
        </form>
      ) : (
        <form action={firstPin} className="card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <input type="hidden" name="next" value={next} />
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            For members who haven&apos;t set a PIN yet. Enter your member number and the email the shop has for you, so we
            know it&apos;s you.
          </p>
          <div className="field">
            <label htmlFor="memberNo" className="label">Member number</label>
            <input id="memberNo" name="memberNo" className="input" required inputMode="numeric" autoComplete="username" maxLength={12} defaultValue={one("no")} />
            <span style={{ fontSize: 14, color: "var(--text-muted)" }}>It&apos;s on your membership card.</span>
          </div>
          <div className="field">
            <label htmlFor="email" className="label">Email</label>
            <input id="email" name="email" type="email" className="input" required autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={200} />
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="pin" className="label">Pick a PIN</label>
              <input id="pin" name="pin" {...pinProps} />
            </div>
            <div className="field">
              <label htmlFor="pin2" className="label">Type it again</label>
              <input id="pin2" name="pin2" {...pinProps} />
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-lg">Save and sign in</button>
        </form>
      )}

      <p style={{ margin: 0, color: "var(--text-muted)" }}>
        Email not working, or forgot your PIN? Call us at{" "}
        <a style={{ color: "var(--text)" }} href="tel:9024019876">902 401 9876</a>.{" "}
        <Link href="/m/login">Back to sign in</Link>
      </p>
    </>
  );
}
