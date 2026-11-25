import Link from "next/link";
import { Suspense } from "react";
import { resendCode, verifyCode } from "@/app/actions";
import { safeNext } from "@/lib/forms";

export const metadata = { title: "Enter your code" };

const ERRORS: Record<string, string> = {
  wrong: "That code isn't right. Check the email and try again.",
  expired: "That code has expired. Send a new one.",
  locked: "Too many tries. Send a new code.",
};
const NOTICES: Record<string, string> = {
  sent: "We sent a new code.",
  wait: "We sent a code less than a minute ago. Check your inbox (and spam).",
};

export default function VerifyPage(props: PageProps<"/m/verify">) {
  return (
    <main className="container page" style={{ maxWidth: 560 }}>
      <Suspense fallback={<div className="skeleton" style={{ height: 300 }} />}>
        <VerifyContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function VerifyContent({ searchParams }: { searchParams: PageProps<"/m/verify">["searchParams"] }) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const email = one("email");
  const next = safeNext(one("next"));
  const error = ERRORS[one("error")];
  const notice = NOTICES[one("notice")];

  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 className="page-title">Check your email</h1>
        <p className="lede">
          We sent a 6-digit code to <strong style={{ color: "var(--text)", overflowWrap: "anywhere" }}>{email}</strong>. It expires in 10 minutes.
        </p>
      </div>
      {notice && <p className="toast" role="status">{notice}</p>}
      {error && <p className="toast toast--warn" role="alert">{error}</p>}
      <form action={verifyCode} className="card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        <div className="field">
          <label htmlFor="code" className="label">Code</label>
          <input
            id="code"
            name="code"
            className="input"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            placeholder="123456"
            autoFocus
            style={{ fontSize: 24, letterSpacing: "0.3em", textAlign: "center", fontVariantNumeric: "tabular-nums" }}
          />
        </div>
        <button type="submit" className="btn btn-primary btn-lg">Continue</button>
      </form>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", alignItems: "center" }}>
        <form action={resendCode}>
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="next" value={next} />
          <button type="submit" className="btn btn-ghost">Send a new code</button>
        </form>
        <Link href={`/m/login?email=${encodeURIComponent(email)}`} className="btn btn-ghost">Use a different email</Link>
      </div>
    </>
  );
}
