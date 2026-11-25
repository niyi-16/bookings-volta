import Link from "next/link";
import { Suspense } from "react";
import { approveMember, registerMember, rejectMember } from "../actions";
import { Check, Search } from "@/components/icons";
import { StaffNav } from "@/components/staff-nav";
import { requireStaff } from "@/lib/auth";
import { fullName, getMember, getPendingMembers, searchMembers } from "@/lib/data";

export const metadata = { title: "Members" };

const MESSAGES: Record<string, { text: string; warn?: boolean }> = {
  approved: { text: "Approved. They can log in and book now." },
  rejected: { text: "Sign-up declined." },
  registered: { text: "Registered. They can log in with that email now." },
  "error=email": { text: "Enter a valid email address.", warn: true },
  "error=name": { text: "Enter a first and last name.", warn: true },
  "error=email-taken": { text: "Another account already uses that email.", warn: true },
  "error=has-email": { text: "That member already has an email on their account.", warn: true },
  "error=gone": { text: "That sign-up was already handled.", warn: true },
};

export default function MembersPage(props: PageProps<"/s/members">) {
  return (
    <main className="container page">
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span className="badge badge-ok" style={{ alignSelf: "flex-start" }}>Staff</span>
        <h1 className="page-title">Members</h1>
        <p className="lede">Approve people who signed up themselves, or register a member yourself.</p>
      </div>
      <Suspense fallback={<div className="skeleton" style={{ height: 420 }} />}>
        <MembersContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function MembersContent({ searchParams }: { searchParams: PageProps<"/s/members">["searchParams"] }) {
  await requireStaff("/s/members");
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = one("q").slice(0, 60);
  const memberId = Number(one("member"));
  const [pending, results, picked] = await Promise.all([
    getPendingMembers(),
    searchMembers(q, 10),
    Number.isInteger(memberId) && memberId > 0 ? getMember(memberId) : null,
  ]);
  const message = Object.entries(MESSAGES).find(([k]) => {
    const [key, value] = k.split("=");
    return value === undefined ? one(key) !== "" : one(key) === value;
  })?.[1];

  return (
    <>
      <StaffNav current="members" />
      {message && <p className={`toast${message.warn ? " toast--warn" : ""}`} role="status">{message.text}</p>}

      <section className="section" aria-labelledby="pending-title">
        <h2 id="pending-title" className="section-title">Waiting for approval · {pending.length}</h2>
        {pending.length === 0 ? (
          <p className="empty">No sign-ups waiting.</p>
        ) : (
          <div className="machine-grid">
            {pending.map((p) => (
              <article key={p.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 20 }}>{fullName(p)}</h3>
                  <p style={{ margin: "2px 0 0", color: "var(--text-muted)", overflowWrap: "anywhere" }}>{p.email}</p>
                  <p style={{ margin: "2px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                    Signed up {new Date(p.created_at).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}
                  </p>
                </div>

                {p.matches.length > 0 && (
                  <div className="field">
                    <span className="label">Already on the list?</span>
                    {p.matches.map((m) => (
                      <form key={m.id} action={approveMember}>
                        <input type="hidden" name="pendingId" value={p.id} />
                        <input type="hidden" name="matchId" value={m.id} />
                        <button type="submit" className="member-option">
                          <span style={{ display: "flex", flexDirection: "column" }}>
                            <span className="member-option-name">Same person as {fullName(m)}</span>
                            <span className="member-option-meta">
                              {m.signoffs.length ? `Keeps sign-offs: ${m.signoffs.join(", ")}` : "No sign-offs"}
                            </span>
                          </span>
                          <Check size={18} />
                        </button>
                      </form>
                    ))}
                  </div>
                )}

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: "auto" }}>
                  <form action={approveMember} style={{ flex: "1 1 160px" }}>
                    <input type="hidden" name="pendingId" value={p.id} />
                    <button type="submit" className="btn btn-primary btn-block">
                      {p.matches.length ? "Approve as new" : "Approve"}
                    </button>
                  </form>
                  <form action={rejectMember} style={{ flex: "1 1 120px" }}>
                    <input type="hidden" name="pendingId" value={p.id} />
                    <button type="submit" className="btn btn-secondary btn-block">Decline</button>
                  </form>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="split split--wide-aside">
        <section className="card section" aria-labelledby="existing-title">
          <h2 id="existing-title" className="section-title">Register someone already on the list</h2>
          <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 15 }}>
            Members from the binder have sign-offs but no email yet. Add their email so they can log in.
          </p>
          <form className="search-row" role="search" action="/s/members">
            <label htmlFor="member-q" className="visually-hidden">Member name</label>
            <input id="member-q" name="q" type="search" className="input" defaultValue={q} placeholder="First or last name" />
            <button type="submit" className="btn btn-primary" aria-label="Search">
              <Search size={20} />
              <span className="hide-mobile">Search</span>
            </button>
          </form>
          {q && results.length === 0 && <p className="empty">No member matches &ldquo;{q}&rdquo;.</p>}
          {results.length > 0 && (
            <ul className="member-list">
              {results.map((m) => (
                <li key={m.id}>
                  {m.email ? (
                    <div className="member-option" style={{ cursor: "default" }}>
                      <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                        <span className="member-option-name">{fullName(m)}</span>
                        <span className="member-option-meta" style={{ overflowWrap: "anywhere" }}>Has an account: {m.email}</span>
                      </span>
                    </div>
                  ) : (
                    <Link
                      href={`/s/members?q=${encodeURIComponent(q)}&member=${m.id}`}
                      scroll={false}
                      className="member-option"
                      aria-current={picked?.id === m.id ? "true" : undefined}
                    >
                      <span style={{ display: "flex", flexDirection: "column" }}>
                        <span className="member-option-name">{fullName(m)}</span>
                        <span className="member-option-meta">{m.signoffs.length ? m.signoffs.join(", ") : "No sign-offs"}</span>
                      </span>
                      {picked?.id === m.id && <Check size={18} />}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
          {picked && !picked.email && (
            <form action={registerMember} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <input type="hidden" name="memberId" value={picked.id} />
              <div className="field">
                <label htmlFor="existing-email" className="label">Email for {fullName(picked)}</label>
                <input id="existing-email" name="email" type="email" className="input" required defaultValue={one("email")} />
              </div>
              <button type="submit" className="btn btn-primary">Register {picked.first_name}</button>
            </form>
          )}
        </section>

        <section className="card section" aria-labelledby="new-title">
          <h2 id="new-title" className="section-title">Register a new member</h2>
          <form action={registerMember} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="first" className="label">First name</label>
                <input id="first" name="firstName" className="input" required autoComplete="off" defaultValue={one("first")} />
              </div>
              <div className="field">
                <label htmlFor="last" className="label">Last name</label>
                <input id="last" name="lastName" className="input" required autoComplete="off" defaultValue={one("last")} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="new-email" className="label">Email</label>
              <input id="new-email" name="email" type="email" className="input" required autoComplete="off" />
            </div>
            <button type="submit" className="btn btn-primary">Register member</button>
          </form>
        </section>
      </div>
    </>
  );
}
