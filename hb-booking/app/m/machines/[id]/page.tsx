import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DayTabs } from "@/components/day-tabs";
import { Alert, Check, ChevronLeft, Lock } from "@/components/icons";
import { canUse, getBookingsOn, getMachine, getMemberSignoffs, getOpeningHours } from "@/lib/data";
import { bookedLabel, slotsFor } from "@/lib/schedule";
import { currentMember } from "@/lib/auth";
import { formatRange, friendlyDay, isDate, shopNow, upcomingOpenDays, weekday } from "@/lib/time";

const ERRORS: Record<string, string> = {
  taken: "Someone booked that time just before you. Pick another free time.",
  signoff: "You need a sign-off before you can book this machine.",
  youth: "Youth members can't book this machine until they're 18.",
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
  // Anyone can see the times. Booking needs a sign-in, and a sign-off for this machine.
  const member = await currentMember();

  const machine = await getMachine(id);
  if (!machine) notFound();

  const now = shopNow();
  const [hours, signoffs] = await Promise.all([
    getOpeningHours(),
    member ? getMemberSignoffs(member.id) : new Set<string>(),
  ]);
  const days = upcomingOpenDays(hours, 6, now);
  const day = typeof sp.day === "string" && isDate(sp.day) && days.includes(sp.day) ? sp.day : days[0];
  if (!day) redirect("/m");

  const open = hours[weekday(day)];
  const access = member ? canUse(machine, member, signoffs) : null;
  const signed = access?.ok ?? false;
  const youthBlocked = access?.ok === false && access.why === "youth";
  const slots = slotsFor({
    open: open.open,
    close: open.close,
    bookings: await getBookingsOn(day, machine.id),
    memberId: member?.id ?? -1,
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
          {!member ? null : signed ? (
            <span className="badge badge-ok"><Check size={14} />You&apos;re signed off</span>
          ) : youthBlocked ? (
            <span className="badge badge-locked"><Lock size={14} />18 and over</span>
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

          {machine.not_alone_from !== null && (
            <div className="notice notice-brand">
              <Alert size={22} />
              <div>
                <strong>From {formatRange(machine.not_alone_from)}, never alone on the {machine.name.toLowerCase()}</strong>
                <p>
                  A second person signed off on the {machine.name.toLowerCase()}, or Theo, must be right there at the
                  machine with you, not just somewhere in the building.
                </p>
              </div>
            </div>
          )}

          {!member && (
            <div className="notice notice-brand">
              <Lock size={22} />
              <div>
                <strong>Sign in to book</strong>
                <p>
                  <Link href={`/m/login?next=${encodeURIComponent(`/m/machines/${machine.id}?day=${day}`)}`}>
                    Sign in with your member number
                  </Link>{" "}
                  to pick a time. You can only book machines you&apos;re signed off on.
                </p>
              </div>
            </div>
          )}

          {youthBlocked && (
            <div className="notice notice-brand">
              <Lock size={22} />
              <div>
                <strong>The {machine.name.toLowerCase().replace("cnc", "CNC")} is for members 18 and over</strong>
                <p>
                  Youth members can book the 3D printers, with a parent or guardian who is a member there the whole
                  visit. That&apos;s a condition of the shop&apos;s insurance.
                </p>
              </div>
            </div>
          )}

          {member && !signed && !youthBlocked && (
            <div className="notice notice-brand">
              <Lock size={22} />
              <div>
                <strong>You&apos;re not signed off on the {machine.name.toLowerCase().replace("cnc", "CNC")} yet</strong>
                {machine.signoff_type === "printer" ? (
                  <p>
                    You can see when it&apos;s free, but you can&apos;t book it until you&apos;re signed off. Theo does
                    printer sign-offs on any open evening, and they take 20 minutes.
                  </p>
                ) : (
                  <p>
                    You can see when it&apos;s free, but you can&apos;t book it until Walt signs you off.{" "}
                    <Link href="/m/training">Join the training list</Link> to see your place and your likely session.
                  </p>
                )}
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
                s.state === "free" ? "Free" : s.state === "mine" ? "Your booking" : s.state === "past" ? "Started" : bookedLabel();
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
