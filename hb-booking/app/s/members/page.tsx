import Link from "next/link";
import { Suspense } from "react";
import { registerMember, setRole, updateMember } from "../actions";
import { Check, Search } from "@/components/icons";
import { SetupCodeForm } from "@/components/setup-code-form";
import { StaffNav } from "@/components/staff-nav";
import { requireStaff } from "@/lib/auth";
import { fullName, getMember, searchMembers } from "@/lib/data";
import { can, ROLES } from "@/lib/roles";

export const metadata = { title: "Members and PINs" };

const MESSAGES: Record<string, { text: string; warn?: boolean }> = {
  registered: { text: "Registered. Now make them a setup code so they can pick a PIN." },
  saved: { text: "Saved." },
  "role-saved": { text: "Staff role saved. It applies the next time they open a page." },
  "own-role": { text: "You can't change your own staff role. Ask another admin.", warn: true },
  "bad-role": { text: "Pick one of the staff roles.", warn: true },
  "number-taken": { text: "Another member already has that member number.", warn: true },
  "bad-number": { text: "Member numbers are up to 12 letters, numbers or dashes.", warn: true },
  "error=number": { text: "Enter their member number. It's on their membership card.", warn: true },
  "error=number-taken": { text: "Another member already has that member number.", warn: true },
  "error=name": { text: "Enter a first and last name.", warn: true },
};

export default function MembersPage(props: PageProps<"/s/members">) {
  return (
    <main className="container page">
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span className="badge badge-ok" style={{ alignSelf: "flex-start" }}>Staff</span>
        <h1 className="page-title">Members and PINs</h1>
        <p className="lede">Register a member, or make a setup code so someone can pick a new PIN.</p>
      </div>
      <Suspense fallback={<div className="skeleton" style={{ height: 420 }} />}>
        <MembersContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function MembersContent({ searchParams }: { searchParams: PageProps<"/s/members">["searchParams"] }) {
  const me = await requireStaff("/s/members", "members");
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = one("q").slice(0, 60);
  const memberId = Number(one("member"));
  const [results, picked] = await Promise.all([
    searchMembers(q, 10),
    Number.isInteger(memberId) && memberId > 0 ? getMember(memberId) : null,
  ]);
  const message = Object.entries(MESSAGES).find(([k]) => {
    const [key, value] = k.split("=");
    return value === undefined ? one(key) !== "" : one(key) === value;
  })?.[1];

  return (
    <>
      <StaffNav current="members" role={me.role} />
      {message && <p className={`toast${message.warn ? " toast--warn" : ""}`} role="status">{message.text}</p>}

      <div className="split split--wide-aside">
        <div style={{ display: "flex", flexDirection: "column", gap: 24, minWidth: 0 }}>
          <section className="card section" aria-labelledby="find-title">
            <h2 id="find-title" className="section-title">Find a member</h2>
            <form className="search-row" role="search" action="/s/members">
              <label htmlFor="member-q" className="visually-hidden">Name or member number</label>
              <input id="member-q" name="q" type="search" className="input" defaultValue={q} placeholder="Name or member number" />
              <button type="submit" className="btn btn-primary" aria-label="Search">
                <Search size={20} />
                <span className="hide-mobile">Search</span>
              </button>
            </form>
            {q && results.length === 0 && <p className="empty">No member matches &ldquo;{q}&rdquo;. Register them below.</p>}
            {results.length > 0 && (
              <ul className="member-list">
                {results.map((m) => (
                  <li key={m.id}>
                    <Link
                      href={`/s/members?q=${encodeURIComponent(q)}&member=${m.id}`}
                      scroll={false}
                      className="member-option"
                      aria-current={picked?.id === m.id ? "true" : undefined}
                    >
                      <span style={{ display: "flex", flexDirection: "column" }}>
                        <span className="member-option-name">{fullName(m)}</span>
                        <span className="member-option-meta">
                          {m.member_no ? `No. ${m.member_no}` : "No member number"}
                          {m.is_youth ? " · youth" : ""} · {m.has_pin ? "has a PIN" : "no PIN yet"}
                          {m.role ? ` · ${ROLES[m.role].label}` : ""}
                        </span>
                      </span>
                      {picked?.id === m.id && <Check size={18} />}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {picked && (
            <section className="card section" aria-labelledby="picked-title">
              <h2 id="picked-title" className="section-title">{fullName(picked)}</h2>
              <form action={updateMember} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <input type="hidden" name="memberId" value={picked.id} />
                <div className="field">
                  <label htmlFor="picked-no" className="label">Member number</label>
                  <input id="picked-no" name="memberNo" className="input" inputMode="numeric" maxLength={12} defaultValue={picked.member_no ?? ""} />
                </div>
                <label style={{ display: "flex", gap: 10, alignItems: "center", minHeight: 44 }}>
                  <input type="checkbox" name="youth" defaultChecked={picked.is_youth} style={{ width: 20, height: 20, margin: 0 }} />
                  Youth member (under 18): printers only, no laser, CNC or saw
                </label>
                <button type="submit" className="btn btn-secondary">Save</button>
              </form>
              <div style={{ borderTop: "1px solid var(--border, #ddd)", paddingTop: 16, display: "flex", flexDirection: "column", gap: 8 }}>
                <span className="label">PIN</span>
                <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 15 }}>
                  {picked.has_pin ? "They have a PIN. If they forgot it, make a new setup code." : "No PIN yet. Make a setup code so they can pick one."}
                </p>
                <SetupCodeForm key={picked.id} memberId={picked.id} name={picked.first_name} />
              </div>
              {can(me.role, "roles") && (
                <form
                  action={setRole}
                  style={{ borderTop: "1px solid var(--border)", paddingTop: 16, display: "flex", flexDirection: "column", gap: 10 }}
                >
                  <input type="hidden" name="memberId" value={picked.id} />
                  <fieldset className="field" style={{ border: 0, margin: 0, padding: 0 }} disabled={picked.id === me.id}>
                    <legend className="label" style={{ marginBottom: 6 }}>Staff role</legend>
                    {[["", "None", "Ordinary member, no staff pages"] as const, ...Object.entries(ROLES).map(([id, r]) => [id, r.label, r.about] as const)].map(
                      ([id, label, about]) => (
                        <label key={id || "none"} style={{ display: "flex", gap: 10, alignItems: "flex-start", minHeight: 44 }}>
                          <input
                            type="radio"
                            name="role"
                            value={id}
                            defaultChecked={(picked.role ?? "") === id}
                            style={{ width: 20, height: 20, margin: "2px 0 0", flex: "none" }}
                          />
                          <span>
                            <strong>{label}</strong>
                            <span style={{ display: "block", fontSize: 14, color: "var(--text-muted)" }}>{about}</span>
                          </span>
                        </label>
                      ),
                    )}
                  </fieldset>
                  {picked.id === me.id ? (
                    <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>This is you. Another admin has to change your role.</p>
                  ) : (
                    <button type="submit" className="btn btn-secondary">Save role</button>
                  )}
                </form>
              )}
            </section>
          )}
        </div>

        <section className="card section" aria-labelledby="new-title">
          <h2 id="new-title" className="section-title">Register a new member</h2>
          <form action={registerMember} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="field">
              <label htmlFor="new-no" className="label">Member number</label>
              <input id="new-no" name="memberNo" className="input" required inputMode="numeric" maxLength={12} autoComplete="off" defaultValue={one("no")} />
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="first" className="label">First name</label>
                <input id="first" name="firstName" className="input" required autoComplete="off" defaultValue={one("first")} />
              </div>
              <div className="field">
                <label htmlFor="last" className="label">Last name or initial</label>
                <input id="last" name="lastName" className="input" required autoComplete="off" defaultValue={one("last")} />
              </div>
            </div>
            <label style={{ display: "flex", gap: 10, alignItems: "center", minHeight: 44 }}>
              <input type="checkbox" name="youth" style={{ width: 20, height: 20, margin: 0 }} />
              Youth member (under 18)
            </label>
            <button type="submit" className="btn btn-primary">Register member</button>
          </form>
        </section>
      </div>
    </>
  );
}
