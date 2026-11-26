import Link from "next/link";
import { Suspense } from "react";
import { bookSession, clearSession, removeEntry } from "./actions";
import { StaffNav } from "@/components/staff-nav";
import { Calendar, Check } from "@/components/icons";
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
  const sessions = upcomingSessions(type, 3, now);
  const bookedOn = (date: string) => entries.filter((e) => e.session_date === date);
  // The first upcoming session with a free place is the one the "Book" buttons offer.
  const openSession = sessions.find((d) => bookedOn(d).length < type.training_places) ?? null;
  const message = Object.entries(MESSAGES).find(([k]) => sp[k] !== undefined || sp.error === k)?.[1];

  return (
    <>
      <StaffNav current="training" role={me.role} />
      {message && <p className={`toast${message.warn ? " toast--warn" : ""}`} role="status">{message.text}</p>}

      <nav className="pills" aria-label="Machines">
        {types.map((t) => (
          <Link key={t.id} href={`/s/training?type=${t.id}`} className="pill" aria-current={t.id === type.id ? "true" : undefined}>
            {t.name} · {counts.get(t.id) ?? 0}
          </Link>
        ))}
      </nav>

      <div className="split split--wide-aside">
        <section className="card section" aria-labelledby="list-title" style={{ minWidth: 0 }}>
          <h2 id="list-title" className="section-title">
            {type.name} · {entries.length === 1 ? "1 person" : `${entries.length} people`} waiting
          </h2>
          {entries.length === 0 ? (
            <p className="empty">Nobody is waiting.</p>
          ) : (
            <ol className="member-list">
              {entries.map((e) => (
                <Entry key={e.id} entry={e} type={type} openSession={openSession} today={now.date} />
              ))}
            </ol>
          )}
        </section>

        <aside className="sticky-aside" aria-label="Sessions">
          <section className="card section" aria-labelledby="sessions-title">
            <h2 id="sessions-title" className="section-title">Next sessions</h2>
            <p style={{ margin: 0, color: "var(--text-muted)" }}>
              The {ORDINAL[type.training_saturday]} Saturday at {formatRange(type.training_hour)}, {type.training_places}{" "}
              places. None from January to March.
            </p>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
              {sessions.map((d) => {
                const booked = bookedOn(d);
                return (
                  <li key={d} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                      <Calendar size={18} />
                      {longDate(d, now.date)}
                      <span className={`badge ${booked.length >= type.training_places ? "badge-ok" : "badge-locked"}`}>
                        {booked.length} of {type.training_places}
                      </span>
                    </span>
                    {booked.length > 0 && (
                      <span style={{ fontSize: 14, color: "var(--text-muted)" }}>{booked.map((b) => b.name).join(", ")}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}

function Entry({
  entry: e,
  type,
  openSession,
  today,
}: {
  entry: WaitlistEntry;
  type: TrainingType;
  openSession: string | null;
  today: string;
}) {
  const past = e.session_date !== null && e.session_date < today;
  const meta = [
    e.member_no ? `No. ${e.member_no}` : e.member_id ? "No member number" : "Not matched to a member",
    `joined ${longDate(e.added_on, today)}`,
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
        </span>
        {e.session_date && (
          <span className={`badge ${past ? "badge-brand" : "badge-ok"}`}>
            {!past && <Check size={14} />}
            {past ? `Was booked ${shortDate(e.session_date, today)}` : `Booked ${shortDate(e.session_date, today)}`}
          </span>
        )}
      </div>
      {past && (
        <p style={{ margin: 0, fontSize: 14 }}>
          Did they come? If Walt signed them off, add it on <Link href="/s">Sign-offs</Link>. If not, clear the session
          so they can be booked again.
        </p>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        {e.session_date ? (
          <form action={clearSession}>
            <input type="hidden" name="entryId" value={e.id} />
            <button type="submit" className="btn btn-ghost">{past ? "Clear session" : "Can't come"}</button>
          </form>
        ) : openSession ? (
          <form action={bookSession}>
            <input type="hidden" name="entryId" value={e.id} />
            <input type="hidden" name="date" value={openSession} />
            <button type="submit" className="btn btn-primary">Book for {shortDate(openSession, today)}</button>
          </form>
        ) : (
          <span style={{ fontSize: 14, color: "var(--text-muted)" }}>The next sessions are full.</span>
        )}
        <details style={{ marginLeft: "auto" }}>
          <summary className="btn btn-ghost" style={{ listStyle: "none" }}>Remove…</summary>
          <form action={removeEntry} style={{ paddingTop: 8 }}>
            <input type="hidden" name="entryId" value={e.id} />
            <button type="submit" className="btn btn-ghost" style={{ color: "var(--brand-ink)" }}>
              Take {e.name.split(" ")[0]} off the {type.name.toLowerCase().replace("cnc", "CNC")} list
            </button>
          </form>
        </details>
      </div>
    </li>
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
