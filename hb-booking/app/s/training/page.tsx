import Link from "next/link";
import { Suspense } from "react";
import { bookSession, clearSession, removeEntry } from "./actions";
import { MachineSelect } from "./machine-select";
import "./training.css";
import { StaffNav } from "@/components/staff-nav";
import { Calendar, Check } from "@/components/icons";
import { ListViewIcon, TableViewIcon } from "@/components/view-icons";
import { requireStaff } from "@/lib/auth";
import { dayLabels, formatRange, shopNow } from "@/lib/time";
import {
  getTrainingTypes,
  getWaitingCounts,
  getWaitlist,
  upcomingSessions,
  type TrainingType,
  type WaitlistEntry,
} from "@/lib/training";

export const metadata = { title: "Training lists" };

const ORDINAL = ["", "first", "second", "third", "fourth", "fifth"];

const MESSAGES: Record<string, { text: string; warn?: boolean }> = {
  booked: { text: "Place booked. They'll see it on their Training page." },
  cleared: { text: "Session place cleared. They keep their place on the list." },
  removed: { text: "Taken off the list." },
  full: { text: "That session is full. Pick the next one.", warn: true },
  date: { text: "That isn't one of the next sessions. Reload the page and try again.", warn: true },
  gone: { text: "That entry isn't on the list any more.", warn: true },
};

type View = "list" | "table";

/** What every row needs to show its buttons. */
type RowContext = { type: TrainingType; openSession: string | null; today: string; view: View };

export default function TrainingListsPage(props: PageProps<"/s/training">) {
  return (
    <main className="container page">
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span className="badge badge-ok" style={{ alignSelf: "flex-start" }}>Staff</span>
        <h1 className="page-title">Training lists</h1>
        <p className="lede">
          Everyone waiting for Walt&apos;s Saturday training, in order. Give the people at the top a place at the next
          session. Adding their sign-off on Sign-offs takes them off the list.
        </p>
      </div>
      <Suspense fallback={<div className="skeleton" style={{ height: 420 }} />}>
        <ListsContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function ListsContent({ searchParams }: { searchParams: PageProps<"/s/training">["searchParams"] }) {
  const me = await requireStaff("/s/training", "members");
  const sp = await searchParams;
  const view: View = sp.view === "table" ? "table" : "list";
  const [types, counts] = await Promise.all([getTrainingTypes(), getWaitingCounts()]);
  const type = types.find((t) => t.id === sp.type) ?? types[0];
  if (!type) {
    return (
      <>
        <StaffNav current="training" role={me.role} />
        <p className="empty">No machine has a training list. Run npm run db:setup.</p>
      </>
    );
  }

  const now = shopNow();
  const entries = await getWaitlist(type.id);
  const sessions = upcomingSessions(type, 3, now).map((date) => ({
    date,
    booked: entries.filter((e) => e.session_date === date),
  }));
  // The first upcoming session with a free place is the one the "Book" buttons offer.
  const openSession = sessions.find((s) => s.booked.length < type.training_places)?.date ?? null;
  const message = Object.entries(MESSAGES).find(([k]) => sp[k] !== undefined || sp.error === k)?.[1];
  const ctx: RowContext = { type, openSession, today: now.date, view };
  const viewHref = (v: View) => `/s/training?type=${type.id}${v === "table" ? "&view=table" : ""}`;
  const title = `${type.name} · ${entries.length === 1 ? "1 person" : `${entries.length} people`} waiting`;
  const schedule = `The ${ORDINAL[type.training_saturday]} Saturday at ${formatRange(type.training_hour)}, ${type.training_places} places. None from January to March.`;

  return (
    <>
      <StaffNav current="training" role={me.role} />
      {message && <p className={`toast${message.warn ? " toast--warn" : ""}`} role="status">{message.text}</p>}

      <div className="tl-toolbar">
        <MachineSelect
          options={types.map((t) => ({ id: t.id, label: `${t.name} (${counts.get(t.id) ?? 0} waiting)` }))}
          selected={type.id}
          view={view}
        />
        <nav className="tl-view-switch" aria-label="View">
          <Link href={viewHref("list")} aria-current={view === "list" ? "true" : undefined} aria-label="List view" title="List view" scroll={false}>
            <ListViewIcon />
          </Link>
          <Link href={viewHref("table")} aria-current={view === "table" ? "true" : undefined} aria-label="Table view" title="Table view" scroll={false}>
            <TableViewIcon />
          </Link>
        </nav>
      </div>

      {view === "table" ? (
        <>
          <section aria-labelledby="sessions-title" className="section">
            <h2 id="sessions-title" className="section-title">Next sessions</h2>
            <p style={{ margin: 0, color: "var(--text-muted)" }}>{schedule}</p>
            <div className="tl-session-row">
              {sessions.map((s) => (
                <div key={s.date} className="tl-session-card">
                  <strong>
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Calendar size={18} />
                      {longDate(s.date, now.date)}
                    </span>
                    <SessionBadge booked={s.booked.length} places={type.training_places} />
                  </strong>
                  <span className="tl-session-names">
                    {s.booked.length ? s.booked.map((b) => b.name).join(", ") : "Nobody booked yet"}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="list-title" className="section">
            <h2 id="list-title" className="section-title">{title}</h2>
            {entries.length === 0 ? (
              <p className="empty">Nobody is waiting.</p>
            ) : (
              <div className="tl-table-wrap">
                <table className="tl-table">
                  <caption className="visually-hidden">{title}, in order</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="tl-num tl-sticky tl-sticky-num">#</th>
                      <th scope="col" className="tl-sticky tl-sticky-name">Name</th>
                      <th scope="col">Member no.</th>
                      <th scope="col">Joined</th>
                      <th scope="col">From</th>
                      <th scope="col">Notes</th>
                      <th scope="col">Session</th>
                      <th scope="col"><span className="visually-hidden">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((e) => (
                      <TableRow key={e.id} entry={e} ctx={ctx} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : (
        <div className="split split--wide-aside">
          <section className="card section" aria-labelledby="list-title" style={{ minWidth: 0 }}>
            <h2 id="list-title" className="section-title">{title}</h2>
            {entries.length === 0 ? (
              <p className="empty">Nobody is waiting.</p>
            ) : (
              <ol className="member-list">
                {entries.map((e) => (
                  <ListItem key={e.id} entry={e} ctx={ctx} />
                ))}
              </ol>
            )}
          </section>

          <aside className="sticky-aside" aria-label="Sessions">
            <section className="card section" aria-labelledby="sessions-title">
              <h2 id="sessions-title" className="section-title">Next sessions</h2>
              <p style={{ margin: 0, color: "var(--text-muted)" }}>{schedule}</p>
              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
                {sessions.map((s) => (
                  <li key={s.date} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                      <Calendar size={18} />
                      {longDate(s.date, now.date)}
                      <SessionBadge booked={s.booked.length} places={type.training_places} />
                    </span>
                    {s.booked.length > 0 && (
                      <span style={{ fontSize: 14, color: "var(--text-muted)" }}>{s.booked.map((b) => b.name).join(", ")}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}

function SessionBadge({ booked, places }: { booked: number; places: number }) {
  return <span className={`badge ${booked >= places ? "badge-ok" : "badge-locked"}`}>{booked} of {places}</span>;
}

function isPast(e: WaitlistEntry, today: string) {
  return e.session_date !== null && e.session_date < today;
}

function memberNoText(e: WaitlistEntry) {
  return e.member_no ? `No. ${e.member_no}` : e.member_id ? "No member number" : "Not matched to a member";
}

function SessionTag({ entry: e, today }: { entry: WaitlistEntry; today: string }) {
  if (!e.session_date) return null;
  const past = isPast(e, today);
  return (
    <span className={`badge ${past ? "badge-brand" : "badge-ok"}`}>
      {!past && <Check size={14} />}
      {past ? `Was booked ${shortDate(e.session_date, today)}` : `Booked ${shortDate(e.session_date, today)}`}
    </span>
  );
}

/** Book / can't come / clear, and remove (two taps). The same buttons in both views. */
function EntryActions({ entry: e, ctx, compact = false }: { entry: WaitlistEntry; ctx: RowContext; compact?: boolean }) {
  const past = isPast(e, ctx.today);
  const view = ctx.view === "table" ? <input type="hidden" name="view" value="table" /> : null;
  return (
    <>
      {e.session_date ? (
        <form action={clearSession}>
          <input type="hidden" name="entryId" value={e.id} />
          {view}
          <button type="submit" className="btn btn-ghost">{past ? "Clear session" : "Can't come"}</button>
        </form>
      ) : ctx.openSession ? (
        <form action={bookSession}>
          <input type="hidden" name="entryId" value={e.id} />
          <input type="hidden" name="date" value={ctx.openSession} />
          {view}
          <button type="submit" className="btn btn-primary">
            {compact ? "Book" : "Book for"} {shortDate(ctx.openSession, ctx.today)}
          </button>
        </form>
      ) : (
        <span style={{ fontSize: 14, color: "var(--text-muted)" }}>Next sessions full</span>
      )}
      <details style={compact ? undefined : { marginLeft: "auto" }}>
        <summary className="btn btn-ghost" style={{ listStyle: "none" }}>Remove…</summary>
        <form action={removeEntry} style={{ paddingTop: 8 }}>
          <input type="hidden" name="entryId" value={e.id} />
          {view}
          <button type="submit" className="btn btn-ghost">
            Take {e.name.split(" ")[0]} off the {ctx.type.name.toLowerCase().replace("cnc", "CNC")} list
          </button>
        </form>
      </details>
    </>
  );
}

function ListItem({ entry: e, ctx }: { entry: WaitlistEntry; ctx: RowContext }) {
  const past = isPast(e, ctx.today);
  const meta = [
    memberNoText(e),
    `joined ${longDate(e.added_on, ctx.today)}`,
    e.source === "sheet" ? "from Theo's sheet" : "joined in the app",
    e.notes,
  ].filter(Boolean);

  return (
    <li className="member-option" style={{ flexDirection: "column", alignItems: "stretch", gap: 10, cursor: "default" }}>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 20, minWidth: 28 }}>{e.position}</span>
        <span style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          <span className="member-option-name">{e.name}</span>
          <span className="member-option-meta">{meta.join(" · ")}</span>
          {e.session_date && (
            <span style={{ marginTop: 6 }}>
              <SessionTag entry={e} today={ctx.today} />
            </span>
          )}
        </span>
      </div>
      {past && <PastHint />}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <EntryActions entry={e} ctx={ctx} />
      </div>
    </li>
  );
}

function TableRow({ entry: e, ctx }: { entry: WaitlistEntry; ctx: RowContext }) {
  const past = isPast(e, ctx.today);
  return (
    <tr>
      <td className="tl-num tl-sticky tl-sticky-num">{e.position}</td>
      <th scope="row" className="tl-name tl-sticky tl-sticky-name">{e.name}</th>
      <td className={`tl-nowrap ${e.member_no ? "" : "tl-muted"}`}>{e.member_no ?? (e.member_id ? "None" : "Not matched")}</td>
      <td className="tl-nowrap">{shortDate(e.added_on, ctx.today)}</td>
      <td className="tl-nowrap tl-muted">{e.source === "sheet" ? "Theo's sheet" : "App"}</td>
      <td className="tl-notes tl-muted">{e.notes}</td>
      <td className="tl-nowrap" title={past ? "Did they come? Add their sign-off, or clear the session." : undefined}>
        {e.session_date ? <SessionTag entry={e} today={ctx.today} /> : <span className="tl-muted">None</span>}
      </td>
      <td>
        <div className="tl-actions">
          <EntryActions entry={e} ctx={ctx} compact />
        </div>
      </td>
    </tr>
  );
}

function PastHint() {
  return (
    <p style={{ margin: 0, fontSize: 14 }}>
      Did they come? If Walt signed them off, add it on <Link href="/s">Sign-offs</Link>. If not, clear the session so
      they can be booked again.
    </p>
  );
}

function longDate(date: string, today: string) {
  const label = dayLabels(date, today).long;
  return date.slice(0, 4) === today.slice(0, 4) ? label : `${label}, ${date.slice(0, 4)}`;
}

function shortDate(date: string, today: string) {
  const label = dayLabels(date, today).medium;
  return date.slice(0, 4) === today.slice(0, 4) ? label : `${label}, ${date.slice(0, 4)}`;
}
