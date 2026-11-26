import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { joinWaitlist, leaveWaitlist } from "@/app/actions";
import { Calendar, Check, ChevronLeft, Lock } from "@/components/icons";
import { currentMember } from "@/lib/auth";
import { getMemberSignoffs } from "@/lib/data";
import { dayLabels, formatRange, shopNow } from "@/lib/time";
import {
  getMyPlaces,
  getTrainingTypes,
  getWaitingCounts,
  joinRefusal,
  NO_TRAINING_MONTHS,
  sessionForPosition,
  upcomingSessions,
  type MyPlace,
  type TrainingType,
} from "@/lib/training";

export const metadata = { title: "Training" };

const ORDINAL = ["", "first", "second", "third", "fourth", "fifth"];

const ERRORS: Record<string, string> = {
  youth: "Youth members can't go on the laser, CNC or saw lists until they're 18. That's a condition of the shop's insurance.",
  orientation: "Do Theo's orientation first. It's 45 minutes on any open evening, Tuesday to Thursday.",
  "signed-off": "You're already signed off on that machine, so you can book it now.",
  already: "You're already on that list.",
  type: "That machine doesn't have a training list.",
};

export default function TrainingPage(props: PageProps<"/m/training">) {
  return (
    <main className="container page">
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <Link href="/m" className="back-link">
          <ChevronLeft size={20} />All machines
        </Link>
        <h1 className="page-title">Training</h1>
        <p className="lede">
          Walt trains the laser, table saw and CNC router on one Saturday morning a month, taking people in the order
          they joined the list. Join a list here and see your place in it.
        </p>
      </div>
      <Suspense fallback={<div className="skeleton" style={{ height: 420 }} />}>
        <TrainingContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function TrainingContent({ searchParams }: { searchParams: PageProps<"/m/training">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const member = await currentMember();
  const [types, counts, places, signoffs] = await Promise.all([
    getTrainingTypes(),
    getWaitingCounts(),
    member ? getMyPlaces(member.id) : ([] as MyPlace[]),
    member ? getMemberSignoffs(member.id) : new Set<string>(),
  ]);
  const now = shopNow();
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  const joined = typeof sp.joined === "string" ? sp.joined : null;
  const joinedType = types.find((t) => t.id === sp.type);

  return (
    <>
      {error && <p className="toast toast--warn" role="alert">{error}</p>}
      {joined && joinedType && (
        <p className="toast" role="status">
          {joined === "kept"
            ? `You were already on Theo's ${joinedType.name.toLowerCase()} list, so you've kept your place.`
            : `You're on the ${joinedType.name.toLowerCase()} list.`}
        </p>
      )}
      {sp.left === "1" && <p className="toast" role="status">You&apos;ve left the list.</p>}

      <div className="split">
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          {types.map((t) => (
            <TrainingCard
              key={t.id}
              type={t}
              waiting={counts.get(t.id) ?? 0}
              place={places.find((p) => p.type.id === t.id) ?? null}
              member={member}
              signoffs={signoffs}
              today={now.date}
            />
          ))}
        </div>

        <aside className="sticky-aside" aria-label="How training works">
          <section className="card section" aria-labelledby="how-title">
            <h2 id="how-title" className="section-title">How it works</h2>
            <ul className="rules" style={{ fontSize: 15 }}>
              <li><Check size={18} />Do Theo&apos;s orientation first: 45 minutes on any open evening.</li>
              <li><Check size={18} />3D printers don&apos;t have a list. Ask Theo on any open evening, it takes 20 minutes.</li>
              <li><Check size={18} />Walt takes people from the top of the list, in order. Miss your Saturday and you wait for the next one.</li>
              <li><Check size={18} />No laser, CNC or saw training from {monthRange()}, while Walt is away.</li>
              <li><Check size={18} />Youth members can&apos;t go on these lists until they&apos;re 18.</li>
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}

function TrainingCard({
  type,
  waiting,
  place,
  member,
  signoffs,
  today,
}: {
  type: TrainingType;
  waiting: number;
  place: MyPlace | null;
  member: { is_youth: boolean } | null;
  signoffs: Set<string>;
  today: string;
}) {
  const next = upcomingSessions(type, 1)[0];
  const ifJoinedNow = sessionForPosition(type, waiting + 1);
  const refusal = member ? joinRefusal(type, member, signoffs, place !== null) : null;
  const lower = type.name.toLowerCase().replace("cnc", "CNC");

  return (
    <section className="card section" aria-labelledby={`t-${type.id}`}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <h2 id={`t-${type.id}`} style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 22 }}>{type.name}</h2>
        {refusal === "signed-off" ? (
          <span className="badge badge-ok"><Check size={14} />Signed off</span>
        ) : refusal === "youth" ? (
          <span className="badge badge-locked"><Lock size={14} />18 and over</span>
        ) : place ? (
          <span className="badge badge-ok">On the list</span>
        ) : null}
      </div>
      <p style={{ margin: 0, color: "var(--text-muted)" }}>
        The {ORDINAL[type.training_saturday]} Saturday of the month at {formatRange(type.training_hour)},{" "}
        {type.training_places} places. {waiting === 1 ? "1 person" : `${waiting} people`} waiting.
        {next ? ` Next session: ${longDate(next, today)}.` : ""}
      </p>

      {place ? (
        <>
          <div className="notice notice-ok">
            <Calendar size={22} />
            <div>
              <strong>
                {place.bookedSession
                  ? `You have a place on ${longDate(place.bookedSession, today)} at ${formatRange(type.training_hour)}`
                  : `You're number ${place.position} of ${place.waiting}`}
              </strong>
              <p>
                {place.bookedSession
                  ? "Can't make it? Tell Theo, and you keep your place on the list."
                  : place.likelySession
                  ? `Likely session: ${longDate(place.likelySession, today)}, if everyone ahead of you goes.`
                  : "Your session is more than a year away."}{" "}
                You joined on {longDate(place.added_on, today)}.
              </p>
            </div>
          </div>
          <form action={leaveWaitlist}>
            <input type="hidden" name="entryId" value={place.entryId} />
            <button type="submit" className="btn btn-ghost">Leave the {lower} list</button>
          </form>
        </>
      ) : refusal === "signed-off" ? (
        <p style={{ margin: 0 }}>
          You can book the {lower} now. <Link href="/m">See free times</Link>.
        </p>
      ) : refusal === "youth" ? (
        <p style={{ margin: 0 }}>Youth members can&apos;t go on this list until they&apos;re 18. That&apos;s the shop&apos;s insurance.</p>
      ) : (
        <>
          <p style={{ margin: 0 }}>
            {ifJoinedNow
              ? `If you join now, your likely session is ${longDate(ifJoinedNow, today)}.`
              : "If you join now, your session is more than a year away."}
          </p>
          {!member ? (
            <Link href="/m/login?next=/m/training" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>
              Sign in to join
            </Link>
          ) : refusal === "orientation" ? (
            <div className="notice notice-brand">
              <Lock size={22} />
              <div>
                <strong>Orientation first</strong>
                <p>Do Theo&apos;s 45-minute orientation on any open evening, Tuesday to Thursday. Then you can join this list.</p>
              </div>
            </div>
          ) : (
            <form action={joinWaitlist}>
              <input type="hidden" name="type" value={type.id} />
              <button type="submit" className="btn btn-primary">Join the {lower} list</button>
            </form>
          )}
        </>
      )}
    </section>
  );
}

function longDate(date: string, today: string) {
  const label = dayLabels(date, today).long;
  return date.slice(0, 4) === today.slice(0, 4) ? label : `${label}, ${date.slice(0, 4)}`;
}

function monthRange() {
  const name = (m: number) => new Date(Date.UTC(2000, m - 1, 1)).toLocaleString("en-CA", { month: "long", timeZone: "UTC" });
  return `${name(NO_TRAINING_MONTHS[0])} to ${name(NO_TRAINING_MONTHS[NO_TRAINING_MONTHS.length - 1])}`;
}
