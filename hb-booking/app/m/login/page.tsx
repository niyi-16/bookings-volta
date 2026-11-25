import { Suspense } from "react";
import { chooseMember, forgetMember } from "@/app/actions";
import { ChevronRight, Search } from "@/components/icons";
import { fullName, searchMembers } from "@/lib/data";
import { currentMember } from "@/lib/session";

export const metadata = { title: "Who's booking?" };

export default function MePage(props: PageProps<"/m/login">) {
  return (
    <main className="container page" style={{ maxWidth: 640 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 className="page-title">Who&apos;s booking?</h1>
        <p className="lede">Find your name once. This device will remember you.</p>
      </div>
      <Suspense fallback={<div className="skeleton" style={{ height: 200 }} />}>
        <MeContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function MeContent({ searchParams }: { searchParams: PageProps<"/m/login">["searchParams"] }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const next = typeof sp.next === "string" ? sp.next : "/m";
  const [member, results] = await Promise.all([currentMember(), searchMembers(q)]);

  return (
    <>
      {member && (
        <div className="card" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <span>
            Booking as <strong>{fullName(member)}</strong>
          </span>
          <form action={forgetMember}>
            <button type="submit" className="btn btn-secondary">Not you?</button>
          </form>
        </div>
      )}

      <form className="field" role="search" action="/m/login">
        <label htmlFor="q" className="label">Your name</label>
        <div className="search-row">
          <input id="q" name="q" type="search" className="input" defaultValue={q} placeholder="First or last name" autoComplete="name" autoFocus={!member} />
          <input type="hidden" name="next" value={next} />
          <button type="submit" className="btn btn-primary" aria-label="Search">
            <Search size={20} />
            <span className="hide-mobile">Search</span>
          </button>
        </div>
      </form>

      {q && results.length === 0 && (
        <p className="empty">
          No one called &ldquo;{q}&rdquo; yet. Ask Theo or Hannah to add you.
        </p>
      )}

      {results.length > 0 && (
        <ul className="member-list" aria-label="Matching members">
          {results.map((m) => (
            <li key={m.id}>
              <form action={chooseMember}>
                <input type="hidden" name="memberId" value={m.id} />
                <input type="hidden" name="next" value={next} />
                <button type="submit" className="member-option">
                  <span style={{ display: "flex", flexDirection: "column" }}>
                    <span className="member-option-name">{fullName(m)}</span>
                    <span className="member-option-meta">
                      {m.signoffs.length ? `Signed off: ${m.signoffs.join(", ")}` : "No sign-offs yet"}
                    </span>
                  </span>
                  <ChevronRight size={18} />
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
