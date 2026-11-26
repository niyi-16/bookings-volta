import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { createBooking } from "@/app/actions";
import { Alert, Ban, ChevronLeft, Clock } from "@/components/icons";
import { displayName, getMachine } from "@/lib/data";
import { currentMember } from "@/lib/auth";
import { formatRange, friendlyDay, isDate, shopNow } from "@/lib/time";

export const metadata = { title: "Check your booking" };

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

      <section className="section" aria-labelledby="before-title">
        <h2 id="before-title" className="section-title">Before you come in</h2>
        <ul className="rules">
          <li><Clock size={20} />Come on time. If you&apos;re 15 minutes late, the slot opens up for someone else.</li>
          <li><Alert size={20} />Never leave a running machine unattended.</li>
          {machine.safety_note && <li><Ban size={20} />{machine.safety_note}</li>}
          {machine.not_alone_from !== null && start + hours > machine.not_alone_from && (
            <li>
              <Alert size={20} />
              <span>
                <strong>Your time runs past {formatRange(machine.not_alone_from)}.</strong> From then, a second person
                signed off on the {machine.name.toLowerCase()}, or Theo, must be at the machine with you.
              </span>
            </li>
          )}
        </ul>
      </section>

      <form action={createBooking} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <input type="hidden" name="machine" value={machine.id} />
        <input type="hidden" name="date" value={day} />
        <input type="hidden" name="start" value={start} />
        <input type="hidden" name="hours" value={hours} />
        <button type="submit" className="btn btn-primary btn-lg btn-block">Confirm booking</button>
        <Link href={back} className="btn btn-secondary btn-block">Back</Link>
      </form>
    </main>
  );
}
