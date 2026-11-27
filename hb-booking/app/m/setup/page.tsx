import Link from "next/link";
import { Suspense } from "react";
import { setupPin } from "@/app/actions";
import { safeNext } from "@/lib/forms";

export const metadata = { title: "Set up your PIN" };

const ERRORS: Record<string, string> = {
  code: "That member number and setup code don't match, or the code has expired. Call us at 902 401 9876 for a new one.",
  locked: "Too many tries with that code. Call us at 902 401 9876 for a new one.",
  pin: "Your PIN must be 4 digits.",
  match: "The two PINs don't match. Type the same 4 digits twice.",
  weak: "Pick a PIN that's harder to guess than 1234 or 0000.",
};
const NOTICES: Record<string, string> = {
  "no-pin": "You haven't set up a PIN yet. Use the setup code given to you.",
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

async function SetupContent({ searchParams }: { searchParams: PageProps<"/m/setup">["searchParams"] }) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const next = safeNext(one("next"));
  const error = ERRORS[one("error")];
  const notice = NOTICES[one("notice")];

  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 className="page-title">Set up your PIN</h1>
        <p className="lede">
          You only do this once. You get a setup code at orientation, or when you get signed off.
        </p>
      </div>
      {notice && <p className="toast" role="status">{notice}</p>}
      {error && <p className="toast toast--warn" role="alert">{error}</p>}
      <form action={setupPin} className="card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <input type="hidden" name="next" value={next} />
        <div className="field">
          <label htmlFor="memberNo" className="label">Member number</label>
          <input id="memberNo" name="memberNo" className="input" required inputMode="numeric" autoComplete="username" maxLength={12} defaultValue={one("no")} />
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
            <input id="pin" name="pin" type="password" className="input" required inputMode="numeric" autoComplete="new-password" pattern="[0-9]{4}" maxLength={4} />
          </div>
          <div className="field">
            <label htmlFor="pin2" className="label">Type it again</label>
            <input id="pin2" name="pin2" type="password" className="input" required inputMode="numeric" autoComplete="new-password" pattern="[0-9]{4}" maxLength={4} />
          </div>
        </div>
        <button type="submit" className="btn btn-primary btn-lg">Save and sign in</button>
      </form>
      <p style={{ margin: 0, color: "var(--text-muted)" }}>
        No setup code? Call us at <a style={{color: "var(--text)"}} href="tel:9024019876">902 401 9876</a>. <Link href="/m/login">Back to sign in</Link>
      </p>
    </>
  );
}
