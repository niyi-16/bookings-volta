import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { DayTabs } from "@/components/day-tabs";
import { Calendar, Check, ChevronRight, Lock } from "@/components/icons";
import {
  canUse,
  getBookingsOn,
  getMachines,
  getMemberSignoffs,
  getOpeningHours,
  getUpcomingBookingsFor,
  type Booking,
  type Machine,
} from "@/lib/data";
import { freeRanges, slotsFor, type Slot } from "@/lib/schedule";
import { currentMember } from "@/lib/auth";
import { getMyPlaces, type MyPlace } from "@/lib/training";
import { dayLabels, formatRange, friendlyDay, isDate, shopNow, upcomingOpenDays, weekday } from "@/lib/time";

export default function Home(props: PageProps<"/m">) {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent searchParams={props.searchParams} />
    </Suspense>
  );
}

async function HomeContent({ searchParams }: { searchParams: PageProps<"/m">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  // Anyone can see free and booked times without signing in. No names are ever shown.
  const member = await currentMember();

  const now = shopNow();
  const [hours, machines, signoffs, mine, places] = await Promise.all([
    getOpeningHours(),
    getMachines(),
    member ? getMemberSignoffs(member.id) : new Set<string>(),
    member ? getUpcomingBookingsFor(member.id, now.date, now.hour) : [],
    member ? getMyPlaces(member.id) : ([] as MyPlace[]),
  ]);
  const days = upcomingOpenDays(hours, 6, now);
  const day = typeof sp.day === "string" && isDate(sp.day) && days.includes(sp.day) ? sp.day : days[0];

  if (!day) {
    return (
      <main className="container page">
        <p className="empty">The shop has no opening hours set up yet.</p>
      </main>
    );
  }

  const open = hours[weekday(day)];
  const bookings = await getBookingsOn(day);
  const isToday = day === now.date;
  const rows = machines.map((m) => ({
    machine: m,
    access: member ? canUse(m, member, signoffs) : null,
    slots: slotsFor({
      open: open.open,
      close: open.close,
      bookings: bookings.filter((b) => b.machine_id === m.id),
      memberId: member?.id ?? -1,
      isToday,
      nowHour: now.hour,
    }),
  }));
  const label = dayLabels(day, now.date);

  return (
    <>
      <section className="hero">
        <div className="container" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div>
            <h1>{member ? `Hi ${member.first_name}, what do you want to use?` : "Machines at Harbourside"}</h1>
            <p>
              Open {label.isToday ? "today" : label.long} {formatRange(open.open, open.close)}. Pick a machine to see
              its free times.{" "}
              {!member && (
                <>
                  <Link href="/m/login?next=/m" style={{ color: "inherit", fontWeight: 700 }}>Sign in</Link> with your
                  member number to book.
                </>
              )}
            </p>
          </div>
          <DayTabs days={days} selected={day} today={now.date} hrefFor={(d) => `/m?day=${d}`} />
        </div>
      </section>

      <main className="container page">
        {sp.cancelled === "1" && <p className="toast" role="status">Your booking was cancelled.</p>}
        {sp.notice === "out" && <p className="toast" role="status">You&apos;re signed out.</p>}
        {sp.error === "staff" && (
          <p className="toast toast--warn" role="alert">Staff pages are only for Harbourside staff accounts.</p>
        )}

        <div className="split">
          <div style={{ display: "flex", flexDirection: "column", gap: 32, minWidth: 0 }}>
            <section className="section" aria-labelledby="machines-title">
              <h2 id="machines-title" className="section-title">
                Machines · {friendlyDay(day, now.date)}
              </h2>
              <div className="machine-grid">
                {rows.map((r) => (
                  <MachineCard key={r.machine.id} machine={r.machine} access={r.access} slots={r.slots} day={day} />
                ))}
              </div>
            </section>

            <section className="section hide-mobile" aria-labelledby="board-title">
              <h2 id="board-title" className="section-title">
                Whole shop · {friendlyDay(day, now.date)}
              </h2>
              <DayBoard rows={rows} open={open.open} close={open.close} day={day} />
            </section>
          </div>

          <aside className="sticky-aside" aria-label="Your bookings and shop rules">
            <section className="card section" aria-labelledby="mine-title">
              <h2 id="mine-title" className="section-title">
                Your bookings
              </h2>
              {!member ? (
                <p style={{ margin: 0, color: "var(--text-muted)" }}>
                  <Link href="/m/login?next=/m">Sign in</Link> to see and make your bookings.
                </p>
              ) : mine.length === 0 ? (
                <p style={{ margin: 0, color: "var(--text-muted)" }}>Nothing booked yet.</p>
              ) : (
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                  {mine.map((b) => (
                    <li key={b.id}>
                      <Link href={`/m/bookings/${b.id}`} className="booking-item" style={{ textDecoration: "none", color: "inherit" }}>
                        <Calendar size={22} className="shrink-0" />
                        <span style={{ display: "flex", flexDirection: "column" }}>
                          <span className="booking-item-title">{b.machine_name}</span>
                          <span className="booking-item-when">
                            {friendlyDay(b.booking_date, now.date)}, {formatRange(b.start_hour, b.end_hour)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="card section" aria-labelledby="training-title">
              <h2 id="training-title" className="section-title">
                Training
              </h2>
              {places.length === 0 ? (
                <p style={{ margin: 0, color: "var(--text-muted)" }}>
                  Waiting for the laser, saw or CNC? <Link href="/m/training">Join a training list</Link> and see your place.
                </p>
              ) : (
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                  {places.map((p) => (
                    <li key={p.entryId}>
                      <Link href="/m/training" className="booking-item" style={{ textDecoration: "none", color: "inherit" }}>
                        <Calendar size={22} className="shrink-0" />
                        <span style={{ display: "flex", flexDirection: "column" }}>
                          <span className="booking-item-title">{p.type.name}: number {p.position} of {p.waiting}</span>
                          <span className="booking-item-when">
                            {p.bookedSession
                              ? `Booked in: ${friendlyDay(p.bookedSession, now.date)}`
                              : p.likelySession
                                ? `Likely ${friendlyDay(p.likelySession, now.date)}`
                                : "More than a year away"}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="card section" aria-labelledby="rules-title">
              <h2 id="rules-title" className="section-title">
                Shop rules
              </h2>
              <ul className="rules" style={{ fontSize: 15 }}>
                <li><Check size={18} />Book 2 hours at most.</li>
                <li><Check size={18} />15 minutes late and the slot opens up.</li>
                <li><Check size={18} />You need a sign-off for the laser, CNC, saw and 3D printers.</li>
                <li><Check size={18} />Laser after 6 PM: never alone. A second person signed off on the laser, or Theo, at the laser with you.</li>
                <li><Check size={18} />Youth members: 3D printers only, with a parent or guardian who is a member there the whole visit.</li>
              </ul>
            </section>
          </aside>
        </div>
      </main>
    </>
  );
}

type Access = ReturnType<typeof canUse> | null;

function MachineCard({ machine, access, slots, day }: { machine: Machine; access: Access; slots: Slot[]; day: string }) {
  const free = freeRanges(slots);
  const signed = access?.ok ?? false;
  return (
    <Link href={`/m/machines/${machine.id}?day=${day}`} className="machine-card">
      <div className="machine-card-head">
        <h3 className="machine-card-name">{machine.name}</h3>
        {access === null ? null : signed ? (
          <span className="badge badge-ok"><Check size={14} />Signed off</span>
        ) : access.ok === false && access.why === "youth" ? (
          <span className="badge badge-locked"><Lock size={14} />18 and over</span>
        ) : (
          <span className="badge badge-locked"><Lock size={14} />Training needed</span>
        )}
      </div>
      {free.length > 0 ? (
        <span className="machine-card-status"><span className="dot" />Free {free.join(", ")}</span>
      ) : (
        <span className="machine-card-status machine-card-status--full">No free times left</span>
      )}
      <span className="machine-card-foot">
        {access === null ? "See times" : signed ? "See times and book" : "See when it's free"}
        <ChevronRight size={18} />
      </span>
    </Link>
  );
}

function DayBoard({
  rows,
  open,
  close,
  day,
}: {
  rows: { machine: Machine; slots: Slot[] }[];
  open: number;
  close: number;
  day: string;
}) {
  const hours = Array.from({ length: close - open }, (_, i) => open + i);
  return (
    <div className="board-wrap">
      <table className="board">
        <caption className="visually-hidden">Every machine&apos;s bookings for the day</caption>
        <thead>
          <tr>
            <th scope="col" style={{ paddingInline: 16 }}>Machine</th>
            {hours.map((h) => (
              <th key={h} scope="col">{formatRange(h)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ machine, slots }) => (
            <tr key={machine.id}>
              <th scope="row">
                <Link href={`/m/machines/${machine.id}?day=${day}`}>{machine.name}</Link>
              </th>
              {boardCells(slots).map((c) => (
                <td key={c.hour} colSpan={c.span}>
                  <div className={`board-cell board-cell--${c.state}`} title={c.text}>{c.text}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function boardCells(slots: Slot[]) {
  const cells: { hour: number; span: number; state: string; text: string }[] = [];
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (s.booking) {
      const b: Booking = s.booking;
      let span = 1;
      while (slots[i + span]?.booking?.id === b.id) span++;
      const text = s.state === "mine" ? "You" : "Booked";
      cells.push({ hour: s.hour, span, state: s.state, text });
      i += span - 1;
    } else {
      cells.push({ hour: s.hour, span: 1, state: s.state, text: s.state === "free" ? "Free" : "" });
    }
  }
  return cells;
}

function HomeSkeleton() {
  return (
    <>
      <section className="hero">
        <div className="container" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <h1>Loading the shop schedule…</h1>
          <div style={{ height: 64 }} />
        </div>
      </section>
      <main className="container page" aria-busy="true">
        <div className="machine-grid">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="skeleton" style={{ height: 120 }} />
          ))}
        </div>
      </main>
    </>
  );
}
