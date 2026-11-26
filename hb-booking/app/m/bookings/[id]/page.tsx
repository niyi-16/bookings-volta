import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { cancelBooking } from "@/app/actions";
import { Check } from "@/components/icons";
import { getBooking } from "@/lib/data";
import { currentMember } from "@/lib/auth";
import { formatRange, friendlyDay, shopNow } from "@/lib/time";

export const metadata = { title: "Your booking" };

export default function BookingPage(props: PageProps<"/m/bookings/[id]">) {
  return (
    <Suspense fallback={<main className="container page"><div className="skeleton" style={{ height: 360 }} /></main>}>
      <BookingContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function BookingContent({
  params,
  searchParams,
}: {
  params: PageProps<"/m/bookings/[id]">["params"];
  searchParams: PageProps<"/m/bookings/[id]">["searchParams"];
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const member = await currentMember();
  if (!member) redirect(`/m/login?next=${encodeURIComponent(`/m/bookings/${id}`)}`);
  const booking = Number.isInteger(Number(id)) ? await getBooking(Number(id)) : null;
  if (!booking || booking.member_id !== member.id) notFound();

  const now = shopNow();
  const isNew = sp.new === "1";
  const cancelled = booking.cancelled_at !== null;

  return (
    <main className="container">
      <div className="done">
        <div className="done-icon"><Check size={44} /></div>
        <h1 className="page-title">{cancelled ? "Booking cancelled" : isNew ? "You're booked" : "Your booking"}</h1>
        <p style={{ margin: 0, fontSize: 18 }}>
          {booking.machine_name}
          <br />
          {friendlyDay(booking.booking_date, now.date)}, {formatRange(booking.start_hour, booking.end_hour)}
        </p>
        {booking.booked_by_name && (
          <p style={{ margin: 0, color: "var(--text-muted)" }}>Booked for you by {booking.booked_by_name} (staff).</p>
        )}
        {!cancelled && (
          <p className="lede">
            It&apos;s on the shop schedule, so nobody can book over you. Others see it as &ldquo;Booked&rdquo;, never your
            name.
          </p>
        )}
        {!cancelled && booking.not_alone_from !== null && booking.end_hour > booking.not_alone_from && (
          <p className="notice notice-brand" style={{ margin: 0, display: "block", textAlign: "left" }}>
            <strong>From {formatRange(booking.not_alone_from)}:</strong> a second person signed off on the{" "}
            {booking.machine_name.toLowerCase()}, or Theo, must be at the machine with you.
          </p>
        )}
        <div className="done-actions">
          <Link href={`/m?day=${booking.booking_date}`} className="btn btn-primary btn-lg">Back to machines</Link>
          {!cancelled && (
            <form action={cancelBooking}>
              <input type="hidden" name="bookingId" value={booking.id} />
              <button type="submit" className="btn btn-secondary btn-block">Cancel this booking</button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
