import Link from "next/link";
import { Suspense } from "react";
import { join } from "@/app/actions";
import { Check } from "@/components/icons";

export const metadata = { title: "Create an account" };

const ERRORS: Record<string, string> = {
  name: "Please enter your first and last name.",
  email: "That doesn't look like an email address.",
  pending: "You've already signed up with this email. A staff member will approve it soon.",
  rejected: "A sign-up with this email wasn't approved. Please talk to Theo or Hannah at the shop.",
};

export default function JoinPage(props: PageProps<"/m/join">) {
  return (
    <main className="container page" style={{ maxWidth: 560 }}>
      <Suspense fallback={<div className="skeleton" style={{ height: 360 }} />}>
        <JoinContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function JoinContent({ searchParams }: { searchParams: PageProps<"/m/join">["searchParams"] }) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");

  if (one("done") === "1") {
    return (
      <div className="done" style={{ minHeight: "50vh" }}>
        <div className="done-icon"><Check size={44} /></div>
        <h1 className="page-title">Thanks, your email is confirmed</h1>
        <p className="lede">
          A staff member will check your sign-up. Once it&apos;s approved you can log in with your email and book any
          machine you&apos;re signed off on.
        </p>
        <Link href="/m/login" className="btn btn-secondary">Back to log in</Link>
      </div>
    );
  }

  const error = ERRORS[one("error")];
  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 className="page-title">Create an account</h1>
        <p className="lede">
          We&apos;ll email you a code to confirm your address. Then a staff member approves your account, usually
          within a day or two.
        </p>
      </div>
      {error && <p className="toast toast--warn" role="alert">{error}</p>}
      <form action={join} className="card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="firstName" className="label">First name</label>
            <input id="firstName" name="firstName" className="input" required autoComplete="given-name" defaultValue={one("first")} />
          </div>
          <div className="field">
            <label htmlFor="lastName" className="label">Last name</label>
            <input id="lastName" name="lastName" className="input" required autoComplete="family-name" defaultValue={one("last")} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="email" className="label">Email</label>
          <input id="email" name="email" type="email" className="input" required autoComplete="email" inputMode="email" defaultValue={one("email")} />
        </div>
        <button type="submit" className="btn btn-primary btn-lg">Email me a code</button>
      </form>
      <p style={{ margin: 0, textAlign: "center" }}>
        Already have an account? <Link href="/m/login">Log in</Link>
      </p>
    </>
  );
}
