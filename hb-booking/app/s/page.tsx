import Link from "next/link";
import { Suspense } from "react";
import { addSignoff, removeSignoff } from "./actions";
import { StaffNav } from "@/components/staff-nav";
import { requireStaff } from "@/lib/auth";
import { Check, ChevronDown, ChevronUp, Search } from "@/components/icons";
import { fullName, getMember, getRecentSignoffs, getSignoffTypes, searchMembers, type MemberResult } from "@/lib/data";
import { query } from "@/lib/db";
import { shopNow } from "@/lib/time";

export const metadata = { title: "Sign-offs" };

const MESSAGES: Record<string, { text: string; warn?: boolean }> = {
  "added=0": { text: "They already had those sign-offs.", warn: true },
  "added=1": { text: "Sign-off added. They can book that machine now." },
  "removed=1": { text: "Sign-off removed." },
  "error=invalid": { text: "Pick at least one machine.", warn: true },
  "error=role": { text: "Your staff role doesn't include that page. Ask an admin (Hannah) if you need it.", warn: true },
  "error=youth": { text: "Youth members can't be signed off on the laser, CNC or saw until they're 18.", warn: true },
};

export default function StaffPage(props: PageProps<"/s">) {
  return (
    <main className="container page">
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span className="badge badge-ok" style={{ alignSelf: "flex-start" }}>Staff</span>
        <h1 className="page-title">Sign off on members training</h1>
        <p className="lede">Each sign-off you add lets that member book the machine straight away.</p>
      </div>
      <Suspense fallback={<div className="skeleton" style={{ height: 420 }} />}>
        <StaffContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function StaffContent({ searchParams }: { searchParams: PageProps<"/s">["searchParams"] }) {
  const me = await requireStaff();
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
  const added = Number(sp.added);
  const message =
    Number.isInteger(added) && added > 1
      ? { text: `${added} sign-offs added. They can book those machines now.`, warn: false }
      : Object.entries(MESSAGES).find(([k]) => {
          const [key, value] = k.split("=");
          return sp[key] === value;
        })?.[1];
  // Keep the open member in the list even after the search box is cleared.
  const list: MemberResult[] =
    picked && !results.some((m) => m.id === picked.id)
      ? [{ ...picked, signoffs: types.filter((t) => pickedTypes.has(t.id)).map((t) => t.name) }, ...results]
      : results;

  return (
    <>
      <StaffNav current="signoffs" role={me.role} />
      {message && (
        <p className={`toast${message.warn ? " toast--warn" : ""}`} role="status">{message.text}</p>
      )}

      <div className="split split--wide-aside">
        <div style={{ display: "flex", flexDirection: "column", gap: 24, minWidth: 0 }}>
          <section className="card section" aria-labelledby="find-title">
            <h2 id="find-title" className="section-title">Find the member</h2>
            <form className="search-row" role="search" action="/s">
              <label htmlFor="staff-q" className="visually-hidden">Name or member number</label>
              <input id="staff-q" name="q" type="search" className="input" defaultValue={q} placeholder="Name or member number" />
              <button type="submit" className="btn btn-primary" aria-label="Search">
                <Search size={20} />
                <span className="hide-mobile">Search</span>
              </button>
            </form>
            {q && results.length === 0 && <p className="empty">No member matches &ldquo;{q}&rdquo;. Add them below.</p>}
            {list.length > 0 && (
              <ul className="member-list">
                {list.map((m) => {
                  const open = picked?.id === m.id;
                  return (
                    <li key={m.id}>
                      <Link
                        href={open ? `/s${q ? `?q=${encodeURIComponent(q)}` : ""}` : `/s?q=${encodeURIComponent(q)}&member=${m.id}`}
                        scroll={false}
                        className={`member-option${open ? " is-open" : ""}`}
                        aria-current={open ? "true" : undefined}
                        aria-expanded={open}
                        aria-controls={open ? `signoff-${m.id}` : undefined}
                      >
                        <span style={{ display: "flex", flexDirection: "column" }}>
                          <span className="member-option-name">{fullName(m)}</span>
                          <span className="member-option-meta">
                            {m.member_no ? `No. ${m.member_no} · ` : ""}
                            {m.is_youth ? "Youth · " : ""}
                            {m.signoffs.length ? m.signoffs.join(", ") : "No sign-offs"}
                          </span>
                        </span>
                        {open ? <ChevronUp size={20} aria-label="Close" /> : <ChevronDown size={20} aria-label="Open" />}
                      </Link>
                      {open && picked && (
                        <form id={`signoff-${m.id}`} action={addSignoff} className="member-panel">
                          <input type="hidden" name="memberId" value={picked.id} />
                          <input type="hidden" name="q" value={q} />
                          <fieldset className="field" style={{ border: 0, margin: 0, padding: 0 }}>
                            <legend className="label" style={{ marginBottom: 6 }}>Machines (pick one or more)</legend>
                            <div className="pills">
                              {types.map((t) => {
                                const has = pickedTypes.has(t.id);
                                const blocked = picked.is_youth && t.adults_only;
                                return (
                                  <label key={t.id} className="pill" aria-disabled={has || blocked ? "true" : undefined} title={has ? "Already signed off" : blocked ? "Youth members: 18 and over only" : undefined}>
                                    <input type="checkbox" name="type" value={t.id} defaultChecked={has} disabled={has || blocked} />
                                    {(has) && <Check size={16} />}
                                    {t.name}
                                    {blocked && " (18+)"}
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
                          <button type="submit" className="btn btn-primary btn-lg">Add sign-offs for {picked.first_name}</button>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {!q && list.length === 0 && (
              <p style={{ margin: 0, color: "var(--text-muted)" }}>Search, then tap a member to add their sign-offs.</p>
            )}
          </section>

          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Member not on the list? <Link href="/s/members">Register them</Link> first.
          </p>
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
