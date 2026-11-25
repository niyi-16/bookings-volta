import Link from "next/link";
import { Suspense } from "react";
import { logout, requestLogin } from "@/app/actions";
import { currentMember } from "@/lib/auth";
import { fullName } from "@/lib/data";
import { safeNext } from "@/lib/forms";

export const metadata = { title: "Log in" };

const ERRORS: Record<string, string> = {
  email: "That doesn't look like an email address.",
  unknown: "There's no account with that email yet. Create one below, or ask staff to register you.",
  pending: "Your sign-up is waiting for a staff member to approve it. You can log in once it's approved.",
  rejected: "This sign-up wasn't approved. Please talk to Theo or Hannah at the shop.",
};
const NOTICES: Record<string, string> = {
  out: "You're logged out.",
  exists: "You already have an account. Log in with your email.",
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
    return (
      <>
        <h1 className="page-title">Your account</h1>
        <div className="card summary">
          <div className="summary-row"><span style={{ color: "var(--text-muted)" }}>Name</span><strong>{fullName(member)}</strong></div>
          <div className="summary-row"><span style={{ color: "var(--text-muted)" }}>Email</span><strong style={{ overflowWrap: "anywhere" }}>{member.email}</strong></div>
          {member.is_staff && <span className="badge badge-ok" style={{ alignSelf: "flex-start" }}>Staff</span>}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <Link href="/m" className="btn btn-primary btn-lg">Book a machine</Link>
          <form action={logout}>
            <button type="submit" className="btn btn-secondary btn-block">Log out</button>
          </form>
        </div>
      </>
    );
  }

  const error = ERRORS[one("error")];
  const notice = NOTICES[one("notice")];

  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 className="page-title">Log in</h1>
        <p className="lede">Enter your email and we&apos;ll send you a 6-digit code. No password needed.</p>
      </div>
      {notice && <p className="toast" role="status">{notice}</p>}
      {error && <p className="toast toast--warn" role="alert">{error}</p>}
      <form action={requestLogin} className="card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <input type="hidden" name="next" value={next} />
        <div className="field">
          <label htmlFor="email" className="label">Email</label>
          <input id="email" name="email" type="email" className="input" required autoComplete="email" inputMode="email" defaultValue={one("email")} autoFocus />
        </div>
        <button type="submit" className="btn btn-primary btn-lg">Email me a code</button>
      </form>
      <p style={{ margin: 0, textAlign: "center" }}>
        New to Harbourside? <Link href="/m/join">Create an account</Link>
      </p>
    </>
  );
}
