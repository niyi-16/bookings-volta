import Link from "next/link";
import { Suspense } from "react";
import { changePin, logout, signIn } from "@/app/actions";
import { currentMember, demoLogin } from "@/lib/auth";
import { fullName } from "@/lib/data";
import { ROLES } from "@/lib/roles";
import { safeNext } from "@/lib/forms";

export const metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  format: "Enter your member number or email, and your 4-digit PIN.",
  wrong: "Those details and PIN don't match. Check them and try again.",
  locked: "Too many wrong tries. Wait 15 minutes, or ask Theo or Hannah for a new setup code.",
  inactive: "This account isn't active. Please talk to Theo or Hannah at the shop.",
};
const NOTICES: Record<string, string> = {
  out: "You're signed out.",
};
const PIN_MESSAGES: Record<string, { text: string; warn?: boolean }> = {
  changed: { text: "PIN changed. You're signed out on your other devices." },
  wrong: { text: "Your current PIN isn't right, so nothing changed.", warn: true },
  locked: { text: "Too many wrong tries. Wait 15 minutes and try again.", warn: true },
  format: { text: "Your new PIN must be 4 digits.", warn: true },
  match: { text: "The two new PINs don't match.", warn: true },
  weak: { text: "Pick a PIN that's harder to guess than 1234 or 0000.", warn: true },
};

export default function LoginPage(props: PageProps<"/m/login">) {
  return (
    <main className="container page" style={{ maxWidth: 560 }}>
      <Suspense fallback={<div className="skeleton" style={{ height: 300 }} />}>
        <LoginContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginContent({ searchParams }: { searchParams: PageProps<"/m/login">["searchParams"] }) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const next = safeNext(one("next"));
  const member = await currentMember();

  if (member) {
    const pinMessage = PIN_MESSAGES[one("pin")];
    return (
      <>
        <h1 className="page-title">Your account</h1>
        <div className="card summary">
          <div className="summary-row"><span style={{ color: "var(--text-muted)" }}>Name</span><strong>{fullName(member)}</strong></div>
          <div className="summary-row"><span style={{ color: "var(--text-muted)" }}>Member number</span><strong>{member.member_no ?? "None yet"}</strong></div>
          {member.role && (
            <>
              <div className="summary-row"><span style={{ color: "var(--text-muted)" }}>Staff role</span><strong>{ROLES[member.role].label}</strong></div>
              <span className="badge badge-ok" style={{ alignSelf: "flex-start" }}>{ROLES[member.role].about}</span>
            </>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <Link href="/m" className="btn btn-primary btn-lg">Book a machine</Link>
          {member.role && <Link href="/s" className="btn btn-secondary btn-block">Staff pages</Link>}
          <form action={logout}>
            <button type="submit" className="btn btn-secondary btn-block">Sign out</button>
          </form>
        </div>
        {pinMessage && (
          <p className={`toast${pinMessage.warn ? " toast--warn" : ""}`} role="status">{pinMessage.text}</p>
        )}
        <details className="card" open={!!pinMessage && pinMessage.warn}>
          <summary style={{ fontWeight: 600, cursor: "pointer", minHeight: 32 }}>Change your PIN</summary>
          <form action={changePin} style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 16 }}>
            <div className="field">
              <label htmlFor="current" className="label">Current PIN</label>
              <input id="current" name="current" type="password" className="input" required inputMode="numeric" autoComplete="current-password" pattern="[0-9]{4}" maxLength={4} />
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="newpin" className="label">New PIN</label>
                <input id="newpin" name="pin" type="password" className="input" required inputMode="numeric" autoComplete="new-password" pattern="[0-9]{4}" maxLength={4} />
              </div>
              <div className="field">
                <label htmlFor="newpin2" className="label">Type it again</label>
                <input id="newpin2" name="pin2" type="password" className="input" required inputMode="numeric" autoComplete="new-password" pattern="[0-9]{4}" maxLength={4} />
              </div>
            </div>
            <button type="submit" className="btn btn-secondary btn-block">Change PIN</button>
          </form>
        </details>
      </>
    );
  }

  const error = ERRORS[one("error")];
  const notice = NOTICES[one("notice")];
  const demo = demoLogin();

  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 className="page-title">Sign in to book</h1>
        <p className="lede">Use your member number or email, and your 4-digit PIN.</p>
      </div>
      {notice && <p className="toast" role="status">{notice}</p>}
      {error && <p className="toast toast--warn" role="alert">{error}</p>}
      <form action={signIn} className="card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <input type="hidden" name="next" value={next} />
        <div className="field">
          <label htmlFor="memberNo" className="label">Member number or email</label>
          <input
            id="memberNo"
            name="memberNo"
            className="input"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={200}
            defaultValue={one("no")}
            autoFocus={!one("no")}
          />
          <span style={{ fontSize: 14, color: "var(--text-muted)" }}>Your number is on your membership card. Or use the email the shop has for you.</span>
        </div>
        <div className="field">
          <label htmlFor="pin" className="label">PIN</label>
          <input
            id="pin"
            name="pin"
            type="password"
            className="input"
            required
            inputMode="numeric"
            autoComplete="current-password"
            pattern="[0-9]{4}"
            maxLength={4}
            autoFocus={!!one("no")}
          />
        </div>
        <label style={{ display: "flex", gap: 10, alignItems: "flex-start", lineHeight: 1.4, minHeight: 44 }}>
          <input type="checkbox" name="remember" defaultChecked style={{ width: 20, height: 20, margin: "2px 0 0", flex: "none" }} />
          <span>
            <strong>Keep me signed in on this device</strong>
            <span style={{ display: "block", fontSize: 14, color: "var(--text-muted)" }}>Untick on a shared computer.</span>
          </span>
        </label>
        <button type="submit" className="btn btn-primary btn-lg">Sign in</button>
      </form>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Link href={`/m/setup?next=${encodeURIComponent(next)}`} style={{ fontWeight: 600 }}>
          First time here? Set up your PIN
        </Link>
        <p style={{ margin: 0, color: "var(--text-muted)" }}>
          <strong style={{ color: "var(--text)" }}>Forgot your PIN?</strong> Call <strong>902 401 9876</strong> or Email <strong>info@harbourside.com</strong>.
        </p>
      </div>

      {demo && (
        <p className="notice notice-brand" style={{ margin: 0, display: "block" }}>
          <strong>Trying it out?</strong> Use demo member <strong>{demo.memberNo}</strong>, PIN <strong>{demo.pin}</strong>.
          It&apos;s a made-up member, not a real one.
        </p>
      )}
    </>
  );
}
