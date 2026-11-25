import Link from "next/link";
import { Suspense } from "react";
import { addMember, addSignoff, removeSignoff } from "@/app/actions";
import { Check, Search } from "@/components/icons";
import { fullName, getMember, getRecentSignoffs, getSignoffTypes, searchMembers } from "@/lib/data";
import { query } from "@/lib/db";
import { shopNow } from "@/lib/time";

export const metadata = { title: "Sign-offs" };

const MESSAGES: Record<string, { text: string; warn?: boolean }> = {
  "added=1": { text: "Sign-off added. They can book that machine now." },
  "added=exists": { text: "They already had that sign-off.", warn: true },
  "removed=1": { text: "Sign-off removed." },
  "error=invalid": { text: "Pick a member and a machine.", warn: true },
  "error=name": { text: "Enter a first and last name.", warn: true },
};

export default function StaffPage(props: PageProps<"/staff">) {
  return (
    <main className="container page">
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span className="badge badge-ok" style={{ alignSelf: "flex-start" }}>Staff</span>
        <h1 className="page-title">Add Walt&apos;s sign-off cards</h1>
        <p className="lede">Each sign-off you add lets that member book the machine straight away.</p>
      </div>
      <Suspense fallback={<div className="skeleton" style={{ height: 420 }} />}>
        <StaffContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function StaffContent({ searchParams }: { searchParams: PageProps<"/staff">["searchParams"] }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const memberId = Number(sp.member);
  const [results, picked, types, recent] = await Promise.all([
    searchMembers(q, 10),
    Number.isInteger(memberId) && memberId > 0 ? getMember(memberId) : null,
    getSignoffTypes(),
    getRecentSignoffs(),
  ]);
  const pickedTypes = picked
    ? new Set(
        (await query<{ signoff_type: string }>("select signoff_type from signoffs where member_id = $1", [picked.id])).map(
          (r) => r.signoff_type,
        ),
      )
    : new Set<string>();
  const message = Object.entries(MESSAGES).find(([k]) => {
    const [key, value] = k.split("=");
    return sp[key] === value;
  })?.[1];

  return (
    <>
      {message && (
        <p className={`toast${message.warn ? " toast--warn" : ""}`} role="status">{message.text}</p>
      )}

      <div className="split split--wide-aside">
        <div style={{ display: "flex", flexDirection: "column", gap: 24, minWidth: 0 }}>
          <section className="card section" aria-labelledby="find-title">
            <h2 id="find-title" className="section-title">1. Find the member</h2>
            <form className="search-row" role="search" action="/staff">
              <label htmlFor="staff-q" className="visually-hidden">Member name</label>
              <input id="staff-q" name="q" type="search" className="input" defaultValue={q} placeholder="First or last name" />
              <button type="submit" className="btn btn-primary" aria-label="Search">
                <Search size={20} />
                <span className="hide-mobile">Search</span>
              </button>
            </form>
            {q && results.length === 0 && <p className="empty">No member matches &ldquo;{q}&rdquo;. Add them below.</p>}
            {results.length > 0 && (
              <ul className="member-list">
                {results.map((m) => (
                  <li key={m.id}>
                    <Link
                      href={`/staff?q=${encodeURIComponent(q)}&member=${m.id}`}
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
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card section" aria-labelledby="add-title">
            <h2 id="add-title" className="section-title">2. Add the sign-off</h2>
            {picked ? (
              <form action={addSignoff} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <input type="hidden" name="memberId" value={picked.id} />
                <p style={{ margin: 0, fontSize: 18 }}>
                  For <strong>{fullName(picked)}</strong>
                </p>
                <fieldset className="field" style={{ border: 0, margin: 0, padding: 0 }}>
                  <legend className="label" style={{ marginBottom: 6 }}>Machine</legend>
                  <div className="pills">
                    {types.map((t) => {
                      const has = pickedTypes.has(t.id);
                      return (
                        <label key={t.id} className="pill" aria-disabled={has ? "true" : undefined}>
                          <input type="radio" name="type" value={t.id} required disabled={has} />
                          {has && <Check size={16} />}
                          {t.name}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="by" className="label">Signed off by</label>
                    <input id="by" name="signedOffBy" className="input" defaultValue="Walt" />
                  </div>
                  <div className="field">
                    <label htmlFor="on" className="label">Trained on</label>
                    <input id="on" name="trainedOn" type="date" className="input" defaultValue={shopNow().date} />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary btn-lg">Add sign-off for {picked.first_name}</button>
              </form>
            ) : (
              <p style={{ margin: 0, color: "var(--text-muted)" }}>Search for a member above and pick them.</p>
            )}
          </section>

          <details className="card">
            <summary style={{ cursor: "pointer", fontWeight: 600, minHeight: 32 }}>Member not on the list? Add them</summary>
            <form action={addMember} style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 14 }}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="first" className="label">First name</label>
                  <input id="first" name="firstName" className="input" required autoComplete="off" />
                </div>
                <div className="field">
                  <label htmlFor="last" className="label">Last name</label>
                  <input id="last" name="lastName" className="input" required autoComplete="off" />
                </div>
              </div>
              <button type="submit" className="btn btn-secondary">Add member</button>
            </form>
          </details>
        </div>

        <aside className="sticky-aside">
          <section className="card section" aria-labelledby="recent-title">
            <h2 id="recent-title" className="section-title">Added in the app</h2>
            {recent.length === 0 ? (
              <p style={{ margin: 0, color: "var(--text-muted)" }}>Nothing yet.</p>
            ) : (
              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                {recent.map((r) => (
                  <li key={r.id} className="notice notice-ok" style={{ alignItems: "center", padding: "8px 8px 8px 14px" }}>
                    <Check size={18} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <strong style={{ display: "inline" }}>{r.first_name} {r.last_name}</strong> · {r.type_name}
                      <span style={{ display: "block", fontSize: 13, color: "var(--text-muted)" }}>
                        by {r.signed_off_by || "unknown"}{r.trained_on ? `, ${r.trained_on}` : ""}
                      </span>
                    </span>
                    <form action={removeSignoff}>
                      <input type="hidden" name="signoffId" value={r.id} />
                      <button type="submit" className="btn btn-ghost">Undo</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
