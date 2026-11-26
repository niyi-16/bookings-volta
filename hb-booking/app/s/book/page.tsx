import Link from "next/link";
import { Suspense } from "react";
import { bookForMember, cancelForMember } from "../actions";
import { StaffNav } from "@/components/staff-nav";
import { Check, ChevronDown, ChevronUp, Search } from "@/components/icons";
import { requireStaff } from "@/lib/auth";
import {
  canUse,
  fullName,
  getBookingsOn,
  getMachines,
  getMember,
  getMemberSignoffs,
  getOpeningHours,
  getUpcomingBookingsFor,
  searchMembers,
  type MemberResult,
} from "@/lib/data";
import { slotsFor } from "@/lib/schedule";
import { dayLabels, formatRange, friendlyDay, isDate, shopNow, upcomingOpenDays, weekday } from "@/lib/time";
import { qs } from "@/lib/forms";

export const metadata = { title: "Book for a member" };

const MESSAGES: Record<string, { text: string; warn?: boolean }> = {
  "cancelled=1": { text: "Booking cancelled. Let the member know." },
  "error=taken": { text: "Someone booked that time just before you. Pick another free time.", warn: true },
  "error=signoff": { text: "They aren't signed off on that machine, so they can't book it.", warn: true },
  "error=youth": { text: "Youth members can't book that machine until they're 18.", warn: true },
  "error=past": { text: "That time has already started. Pick a later one.", warn: true },
  "error=hours": { text: "That time doesn't fit in opening hours. Pick a shorter length or an earlier start.", warn: true },
  "error=length": { text: "That's longer than this machine allows.", warn: true },
  "error=day": { text: "You can only book the days shown here.", warn: true },
  "error=machine": { text: "Pick a machine.", warn: true },
  "error=member": { text: "That member isn't active.", warn: true },
  "error=invalid": { text: "Something was missing. Try again.", warn: true },
};

export default function BookForMemberPage(props: PageProps<"/s/book">) {
  return (
    <main className="container page">
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span className="badge badge-ok" style={{ alignSelf: "flex-start" }}>Staff</span>
        <h1 className="page-title">Book for a member</h1>
        <p className="lede">
          For a member who phones or asks at the desk. The same rules apply as when they book themselves, and the
          booking shows in their account as made by you.
        </p>
      </div>
      <Suspense fallback={<div className="skeleton" style={{ height: 420 }} />}>
        <BookContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function BookContent({ searchParams }: { searchParams: PageProps<"/s/book">["searchParams"] }) {
  const me = await requireStaff("/s/book", "book");
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = one("q").slice(0, 60);
  const memberId = Number(one("member"));
  const now = shopNow();

  const [results, picked, machines, opening] = await Promise.all([
    searchMembers(q, 10),
    Number.isInteger(memberId) && memberId > 0 ? getMember(memberId) : null,
    getMachines(),
    getOpeningHours(),
  ]);
  const signoffs = picked ? await getMemberSignoffs(picked.id) : new Set<string>();
  const upcoming = picked ? await getUpcomingBookingsFor(picked.id, now.date, now.hour) : [];

  const days = upcomingOpenDays(opening, 6, now);
  const machine = machines.find((m) => m.id === one("machine")) ?? null;
  const access = picked && machine ? canUse(machine, picked, signoffs) : null;
  const day = isDate(one("day")) && days.includes(one("day")) ? one("day") : days[0];
  const open = day ? opening[weekday(day)] : undefined;
  const slots =
    picked && machine && access?.ok && day && open
      ? slotsFor({
          open: open.open,
          close: open.close,
          bookings: await getBookingsOn(day, machine.id),
          memberId: picked.id,
          isToday: day === now.date,
          nowHour: now.hour,
        })
      : [];

  const booked = Number(one("booked"));
  const justBooked = Number.isInteger(booked) ? upcoming.find((b) => b.id === booked) : undefined;
  const message = justBooked
    ? {
        text: `Booked: ${justBooked.machine_name}, ${friendlyDay(justBooked.booking_date, now.date)}, ${formatRange(justBooked.start_hour, justBooked.end_hour)}. Tell ${picked?.first_name} the time.`,
        warn: false,
      }
    : Object.entries(MESSAGES).find(([k]) => {
        const [key, value] = k.split("=");
        return sp[key] === value;
      })?.[1];

  const list: MemberResult[] =
    picked && !results.some((m) => m.id === picked.id)
      ? [{ ...picked, signoffs: machines.filter((m) => m.signoff_type && signoffs.has(m.signoff_type)).map((m) => m.signoff_name ?? m.name) }, ...results]
      : results;
  const link = (extra: Record<string, string | number | undefined>) =>
    `/s/book${qs({ q, member: picked?.id, ...extra })}`;

  return (
    <>
      <StaffNav current="book" role={me.role} />
      {message && <p className={`toast${message.warn ? " toast--warn" : ""}`} role="status">{message.text}</p>}

      <section className="card section" aria-labelledby="find-title" style={{ maxWidth: 760 }}>
        <h2 id="find-title" className="section-title">Find the member</h2>
        <form className="search-row" role="search" action="/s/book">
          <label htmlFor="book-q" className="visually-hidden">Name or member number</label>
          <input id="book-q" name="q" type="search" className="input" defaultValue={q} placeholder="Name or member number" />
          <button type="submit" className="btn btn-primary" aria-label="Search">
            <Search size={20} />
            <span className="hide-mobile">Search</span>
          </button>
        </form>
        {q && list.length === 0 && <p className="empty">No member matches &ldquo;{q}&rdquo;.</p>}
        {!q && list.length === 0 && (
          <p style={{ margin: 0, color: "var(--text-muted)" }}>Ask for their member number, search, then tap them.</p>
        )}

        {list.length > 0 && (
          <ul className="member-list">
            {list.map((m) => {
              const isOpen = picked?.id === m.id;
              return (
                <li key={m.id}>
                  <Link
                    href={isOpen ? `/s/book${qs({ q })}` : `/s/book${qs({ q, member: m.id })}`}
                    scroll={false}
                    className={`member-option${isOpen ? " is-open" : ""}`}
                    aria-current={isOpen ? "true" : undefined}
                    aria-expanded={isOpen}
                  >
                    <span style={{ display: "flex", flexDirection: "column" }}>
                      <span className="member-option-name">{fullName(m)}</span>
                      <span className="member-option-meta">
                        {m.member_no ? `No. ${m.member_no} · ` : ""}
                        {m.is_youth ? "Youth · " : ""}
                        {m.signoffs.length ? m.signoffs.join(", ") : "No sign-offs"}
                      </span>
                    </span>
                    {isOpen ? <ChevronUp size={20} aria-label="Close" /> : <ChevronDown size={20} aria-label="Open" />}
                  </Link>

                  {isOpen && picked && (
                    <div className="member-panel">
                      {upcoming.length > 0 && (
                        <div className="field">
                          <span className="label">Their upcoming bookings</span>
                          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                            {upcoming.map((b) => (
                              <li key={b.id} className="notice notice-ok" style={{ alignItems: "center", padding: "8px 8px 8px 14px" }}>
                                <Check size={18} />
                                <span style={{ flex: 1, minWidth: 0 }}>
                                  <strong style={{ display: "inline" }}>{b.machine_name}</strong> ·{" "}
                                  {friendlyDay(b.booking_date, now.date)}, {formatRange(b.start_hour, b.end_hour)}
                                </span>
                                <form action={cancelForMember}>
                                  <input type="hidden" name="bookingId" value={b.id} />
                                  <input type="hidden" name="memberId" value={picked.id} />
                                  <input type="hidden" name="q" value={q} />
                                  <button type="submit" className="btn btn-ghost">Cancel</button>
                                </form>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="field">
                        <span className="label">Machine</span>
                        <div className="pills">
                          {machines.map((mc) => {
                            const ok = canUse(mc, picked, signoffs);
                            if (!ok.ok) {
                              return (
                                <span key={mc.id} className="pill" aria-disabled="true" title={ok.why === "youth" ? "Youth members: 18 and over only" : "Not signed off"}>
                                  {mc.name}
                                  {ok.why === "youth" ? " (18+)" : " (no sign-off)"}
                                </span>
                              );
                            }
                            return (
                              <Link key={mc.id} href={link({ machine: mc.id, day })} scroll={false} className="pill" aria-current={machine?.id === mc.id ? "true" : undefined}>
                                {mc.name}
                              </Link>
                            );
                          })}
                        </div>
                      </div>

                      {machine && access?.ok && (
                        <>
                          <div className="field">
                            <span className="label">Day</span>
                            <div className="pills">
                              {days.map((d) => {
                                const l = dayLabels(d, now.date);
                                return (
                                  <Link key={d} href={link({ machine: machine.id, day: d })} scroll={false} className="pill" aria-current={d === day ? "true" : undefined}>
                                    {l.isToday ? "Today" : l.isTomorrow ? "Tomorrow" : l.medium}
                                  </Link>
                                );
                              })}
                            </div>
                          </div>

                          <form action={bookForMember} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                            <input type="hidden" name="memberId" value={picked.id} />
                            <input type="hidden" name="machine" value={machine.id} />
                            <input type="hidden" name="date" value={day} />
                            <input type="hidden" name="q" value={q} />
                            <fieldset className="field" style={{ border: 0, margin: 0, padding: 0 }}>
                              <legend className="label" style={{ marginBottom: 6 }}>Start time</legend>
                              {slots.some((s) => s.state === "free") ? (
                                <div className="pills">
                                  {slots.map((s) => {
                                    const free = s.state === "free";
                                    return (
                                      <label key={s.hour} className="pill" aria-disabled={free ? undefined : "true"} title={free ? undefined : s.state === "mine" ? `Already ${picked.first_name}'s` : s.state === "past" ? "Already started" : "Booked"}>
                                        <input type="radio" name="start" value={s.hour} required disabled={!free} />
                                        {formatRange(s.hour)}
                                        {s.state === "mine" && " (theirs)"}
                                        {s.state === "booked" && " (booked)"}
                                      </label>
                                    );
                                  })}
                                </div>
                              ) : (
                                <p style={{ margin: 0, color: "var(--text-muted)" }}>Nothing free that day. Try another day.</p>
                              )}
                            </fieldset>
                            <div className="field" style={{ maxWidth: 240 }}>
                              <label htmlFor="hours" className="label">How long</label>
                              <select id="hours" name="hours" className="input" defaultValue="1">
                                {Array.from({ length: machine.max_hours }, (_, i) => i + 1).map((h) => (
                                  <option key={h} value={h}>{h === 1 ? "1 hour" : `${h} hours`}</option>
                                ))}
                              </select>
                            </div>
                            {machine.not_alone_from !== null && (
                              <p className="notice notice-brand" style={{ margin: 0, display: "block" }}>
                                <strong>Tell them:</strong> from {formatRange(machine.not_alone_from)}, a second person signed off on the{" "}
                                {machine.name.toLowerCase()}, or Theo, must be at the machine with them.
                              </p>
                            )}
                            <button type="submit" className="btn btn-primary btn-lg" disabled={!slots.some((s) => s.state === "free")}>
                              Book for {picked.first_name}
                            </button>
                          </form>
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
