import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DayTabs } from "@/components/day-tabs";
import { Check, ChevronLeft, Lock } from "@/components/icons";
import { getBookingsOn, getMachine, getMemberSignoffs, getOpeningHours } from "@/lib/data";
import { bookedLabel, slotsFor } from "@/lib/schedule";
import { currentMember } from "@/lib/session";
import { formatRange, friendlyDay, isDate, shopNow, upcomingOpenDays, weekday } from "@/lib/time";

const ERRORS: Record<string, string> = {
  taken: "Someone booked that time just before you. Pick another free time.",
  signoff: "You need a sign-off before you can book this machine.",
  past: "That time has already started. Pick a later one.",
  hours: "That time is outside opening hours.",
  length: "That's longer than this machine allows.",
  day: "You can only book the days shown here.",
};

export default function MachinePage(props: PageProps<"/m/machines/[id]">) {
  return (
    <Suspense fallback={<main className="container page"><div className="skeleton" style={{ height: 420 }} /></main>}>
      <MachineContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function MachineContent({
  params,
  searchParams,
}: {
  params: PageProps<"/m/machines/[id]">["params"];
  searchParams: PageProps<"/m/machines/[id]">["searchParams"];
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const member = await currentMember();
  if (!member) redirect(`/m/login?next=${encodeURIComponent(`/m/machines/${id}`)}`);

  const machine = await getMachine(id);
  if (!machine) notFound();

  const now = shopNow();
  const [hours, signoffs] = await Promise.all([getOpeningHours(), getMemberSignoffs(member.id)]);
  const days = upcomingOpenDays(hours, 6, now);
  const day = typeof sp.day === "string" && isDate(sp.day) && days.includes(sp.day) ? sp.day : days[0];
  if (!day) redirect("/m");

  const open = hours[weekday(day)];
  const signed = !machine.signoff_type || signoffs.has(machine.signoff_type);
  const slots = slotsFor({
    open: open.open,
    close: open.close,
    bookings: await getBookingsOn(day, machine.id),
    memberId: member.id,
    isToday: day === now.date,
    nowHour: now.hour,
  });

  // Work out the selection from the URL: a start hour plus a length that fits in the free run.
  const isFree = (h: number) => slots.find((s) => s.hour === h)?.state === "free";
  const wantHours = Math.min(Math.max(Number(sp.hours) || 1, 1), machine.max_hours);
  const rawStart = Number(sp.start);
  const start = signed && Number.isInteger(rawStart) && isFree(rawStart) ? rawStart : null;
  let length = 0;
  if (start !== null) while (length < wantHours && isFree(start + length)) length++;
  const maxFromStart = (() => {
    if (start === null) return machine.max_hours;
    let n = 0;
    while (n < machine.max_hours && isFree(start + n)) n++;
    return n;
  })();

  const base = `/m/machines/${machine.id}?day=${day}`;
  const hrefFor = (s: number | null, h: number) => (s === null ? `${base}&hours=${h}` : `${base}&start=${s}&hours=${h}`);
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;

  return (
    <main className="container page">
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <Link href={`/m?day=${day}`} className="back-link">
          <ChevronLeft size={20} />All machines
        </Link>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, justifyContent: "space-between" }}>
          <h1 className="page-title">{machine.name}</h1>
          {signed ? (
            <span className="badge badge-ok"><Check size={14} />You&apos;re signed off</span>
          ) : (
            <span className="badge badge-locked"><Lock size={14} />Training needed</span>
          )}
        </div>
        <DayTabs days={days} selected={day} today={now.date} hrefFor={(d) => `/m/machines/${machine.id}?day=${d}`} />
      </div>

      {error && <p className="toast toast--warn" role="alert">{error}</p>}

      <div className="split split--wide-aside">
        <section className="section" aria-labelledby="times-title">
          <h2 id="times-title" className="section-title">
            {friendlyDay(day, now.date)} · {formatRange(open.open, open.close)}
          </h2>

          {!signed && (
            <div className="notice notice-brand">
              <Lock size={22} />
              <div>
                <strong>You&apos;re not signed off on the {machine.name.toLowerCase().replace("cnc", "CNC")} yet</strong>
                <p>
                  You can see when it&apos;s free, but you can&apos;t book it until Walt signs you off. Ask Theo or
                  Hannah to put you on the next training session.
                </p>
              </div>
            </div>
          )}

          <ul className="slots" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {slots.map((s) => {
              const label = formatRange(s.hour, s.hour + 1);
              const selected = start !== null && s.hour >= start && s.hour < start + length;
              if (selected) {
                return (
                  <li key={s.hour}>
                    <Link href={hrefFor(null, wantHours)} scroll={false} className="slot slot--selected" aria-label={`${label}, selected. Tap to clear`}>
                      <span className="slot-time">{label}</span>
                      <span className="slot-state"><Check size={18} />Selected</span>
                    </Link>
                  </li>
                );
              }
              if (s.state === "free" && signed) {
                return (
                  <li key={s.hour}>
                    <Link href={hrefFor(s.hour, wantHours)} scroll={false} className="slot slot--free" aria-label={`${label}, free. Select`}>
                      <span className="slot-time">{label}</span>
                      <span className="slot-state"><span className="dot" />Free</span>
                    </Link>
                  </li>
                );
              }
              const cls = s.state === "free" ? "slot--locked" : `slot--${s.state}`;
              const text =
                s.state === "free" ? "Free" : s.state === "mine" ? "Your booking" : s.state === "past" ? "Started" : bookedLabel(s.booking!);
              return (
                <li key={s.hour}>
                  <div className={`slot ${cls}`}>
                    <span className="slot-time">{label}</span>
                    <span className="slot-state">
                      {s.state === "free" && <span className="dot" />}
                      {text}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {signed && (
          <aside className="sticky-aside" aria-label="Your booking">
            <div className="book-panel">
              <div className="book-panel-summary">
                <span className="section-title">Your booking</span>
                <span style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 700 }}>
                  {start !== null ? `${formatRange(start, start + length)}` : "Pick a free time"}
                </span>
                <span style={{ color: "var(--text-muted)" }}>{friendlyDay(day, now.date)}</span>
              </div>
              <div className="field">
                <span className="label" id="length-label">How long?</span>
                <div className="pills" role="group" aria-labelledby="length-label">
                  {Array.from({ length: machine.max_hours }, (_, i) => i + 1).map((h) => {
                    const ok = h <= maxFromStart;
                    const text = h === 1 ? "1 hour" : `${h} hours`;
                    return ok ? (
                      <Link
                        key={h}
                        href={hrefFor(start, h)}
                        scroll={false}
                        className="pill"
                        aria-current={(start !== null ? length : wantHours) === h ? "true" : undefined}
                      >
                        {text}
                      </Link>
                    ) : (
                      <span key={h} className="pill" aria-disabled="true" title="The next hour is taken">
                        {text}
                      </span>
                    );
                  })}
                </div>
                <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
                  {machine.max_hours} hours at most. If you&apos;re 15 minutes late, the slot opens up.
                </p>
              </div>
              {start !== null ? (
                <Link href={`/m/machines/${machine.id}/confirm?day=${day}&start=${start}&hours=${length}`} className="btn btn-primary btn-lg btn-block">
                  Book {formatRange(start, start + length)}
                </Link>
              ) : (
                <span className="btn btn-lg btn-block" aria-disabled="true">Pick a free time</span>
              )}
            </div>
          </aside>
        )}
      </div>
    </main>
  );
}
