import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { createBooking } from "@/app/actions";
import { Alert, Ban, ChevronLeft, Clock } from "@/components/icons";
import { displayName, getMachine } from "@/lib/data";
import { currentMember } from "@/lib/auth";
import { bookingRules } from "@/lib/rules";
import { formatRange, friendlyDay, isDate, shopNow } from "@/lib/time";

export const metadata = { title: "Check your booking" };

const ICONS = { clock: Clock, alert: Alert, ban: Ban };

export default function ConfirmPage(props: PageProps<"/m/machines/[id]/confirm">) {
  return (
    <Suspense fallback={<main className="container page"><div className="skeleton" style={{ height: 360 }} /></main>}>
      <ConfirmContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function ConfirmContent({
  params,
  searchParams,
}: {
  params: PageProps<"/m/machines/[id]/confirm">["params"];
  searchParams: PageProps<"/m/machines/[id]/confirm">["searchParams"];
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const member = await currentMember();
  if (!member) redirect(`/m/login?next=${encodeURIComponent(`/m/machines/${id}`)}`);
  const machine = await getMachine(id);
  if (!machine) notFound();

  const day = typeof sp.day === "string" && isDate(sp.day) ? sp.day : null;
  const start = Number(sp.start);
  const hours = Number(sp.hours);
  if (!day || !Number.isInteger(start) || !Number.isInteger(hours)) redirect(`/m/machines/${machine.id}`);
  // Final checks (sign-off, clashes, opening hours) happen in createBooking.

  const now = shopNow();
  const back = `/m/machines/${machine.id}?day=${day}&start=${start}&hours=${hours}`;
  const rules = bookingRules(machine, start, hours);

  return (
    <main className="container page" style={{ maxWidth: 720 }}>
      <Link href={back} className="back-link">
        <ChevronLeft size={20} />Change time
      </Link>
      <h1 className="page-title">Check your booking</h1>

      <div className="card">
        <dl className="summary" style={{ margin: 0 }}>
          <div className="summary-row"><dt>Machine</dt><dd>{machine.name}</dd></div>
          <div className="summary-row"><dt>Day</dt><dd>{friendlyDay(day, now.date)}</dd></div>
          <div className="summary-row"><dt>Time</dt><dd>{formatRange(start, start + hours)}</dd></div>
          <div className="summary-row"><dt>Booked by</dt><dd>{displayName(member)}</dd></div>
        </dl>
      </div>

      {sp.error === "rules" && (
        <p className="toast toast--warn" role="alert">Tick each rule to show you agree, then confirm.</p>
      )}

      <form action={createBooking} className="confirm-form" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <input type="hidden" name="machine" value={machine.id} />
        <input type="hidden" name="date" value={day} />
        <input type="hidden" name="start" value={start} />
        <input type="hidden" name="hours" value={hours} />
        <fieldset className="section rules-check" style={{ border: 0, padding: 0, margin: "0 0 14px" }}>
          <legend className="section-title" style={{ padding: 0 }}>Before you book, tick each rule</legend>
          {rules.map((r) => {
            const Icon = ICONS[r.icon];
            return (
              <label key={r.id} className="rule-check">
                <input type="checkbox" name="rule" value={r.id} required />
                <Icon size={20} />
                <span>{r.lead && <strong>{r.lead} </strong>}{r.text}</span>
              </label>
            );
          })}
        </fieldset>
        <button type="submit" className="btn btn-primary btn-lg btn-block confirm-btn">Confirm booking</button>
        <p className="confirm-hint">Tick every rule above to confirm.</p>
        <Link href={back} className="btn btn-secondary btn-block">Back</Link>
      </form>
    </main>
  );
}
