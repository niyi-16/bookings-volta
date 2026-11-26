import "server-only";
import { query } from "./db";
import { addDays, shopNow, weekday } from "./time";

// Walt is in Florida every January to March, so there's no laser, CNC or saw training then.
export const NO_TRAINING_MONTHS = [1, 2, 3];

export type TrainingType = {
  id: string;
  name: string;
  adults_only: boolean;
  training_saturday: number;
  training_places: number;
  training_hour: number;
};

export type MyPlace = {
  entryId: number;
  type: TrainingType;
  /** 1 = next in line. */
  position: number;
  waiting: number;
  added_on: string;
  /** The session they'll most likely get a place at, if everyone ahead of them goes. */
  likelySession: string | null;
  /** The session staff have given them a place at, if any. */
  bookedSession: string | null;
};

/** Machines Walt trains on a Saturday, with a waiting list. */
export async function getTrainingTypes() {
  return query<TrainingType>(
    `select id, name, adults_only, training_saturday, training_places, training_hour
     from signoff_types where training_saturday is not null and training_places is not null
     order by training_saturday`,
  );
}

/** The nth Saturday of a month, as "YYYY-MM-DD", or null if that month has no such Saturday. */
function nthSaturday(year: number, month: number, n: number) {
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const firstSat = addDays(first, (6 - weekday(first) + 7) % 7);
  const date = addDays(firstSat, (n - 1) * 7);
  return Number(date.slice(5, 7)) === month ? date : null;
}

/** The next `count` training sessions for a type, skipping January to March and any session already started. */
export function upcomingSessions(type: TrainingType, count: number, now = shopNow()) {
  const sessions: string[] = [];
  let year = Number(now.date.slice(0, 4));
  let month = Number(now.date.slice(5, 7));
  for (let i = 0; i < 120 && sessions.length < count; i++) {
    if (!NO_TRAINING_MONTHS.includes(month)) {
      const date = nthSaturday(year, month, type.training_saturday);
      const started = date !== null && (date < now.date || (date === now.date && now.hour >= type.training_hour));
      if (date && !started) sessions.push(date);
    }
    month++;
    if (month > 12) {
      month = 1;
      year++;
    }
  }
  return sessions;
}

/** Which session a given place in the queue lands on, counting the places each session has. */
export function sessionForPosition(type: TrainingType, position: number, now = shopNow()) {
  const index = Math.ceil(position / type.training_places) - 1;
  return upcomingSessions(type, index + 1, now)[index] ?? null;
}

/** The member's places on every waiting list they're on. */
export async function getMyPlaces(memberId: number): Promise<MyPlace[]> {
  const [types, rows] = await Promise.all([
    getTrainingTypes(),
    query<{ id: number; signoff_type: string; added_on: string; position: number; waiting: number; session_date: string | null }>(
      `select id, signoff_type, added_on, position, waiting, session_date from (
         select w.id, w.member_id, w.signoff_type, w.added_on, w.session_date,
                row_number() over (partition by w.signoff_type order by w.added_on, w.id)::int as position,
                count(*) over (partition by w.signoff_type)::int as waiting
         from waitlist w where w.removed_at is null
       ) q where member_id = $1`,
      [memberId],
    ),
  ]);
  const now = shopNow();
  return rows.flatMap((r) => {
    const type = types.find((t) => t.id === r.signoff_type);
    if (!type) return [];
    return [{
      entryId: r.id,
      type,
      position: r.position,
      waiting: r.waiting,
      added_on: r.added_on,
      likelySession: sessionForPosition(type, r.position, now),
      bookedSession: r.session_date && r.session_date >= now.date ? r.session_date : null,
    }];
  });
}

/** How many people are waiting for each machine right now. */
export async function getWaitingCounts() {
  const rows = await query<{ signoff_type: string; n: number }>(
    "select signoff_type, count(*)::int as n from waitlist where removed_at is null group by signoff_type",
  );
  return new Map(rows.map((r) => [r.signoff_type, r.n]));
}

/** Orientation is done if it's recorded, or if Walt or Theo has signed them off on anything (everyone does orientation first). */
export function hasOrientation(signoffs: Set<string>) {
  return signoffs.size > 0;
}

export type JoinRefusal = "youth" | "orientation" | "signed-off" | "already" | "type";

/** Why this member can't join this list, or null if they can. */
export function joinRefusal(
  type: TrainingType | undefined,
  member: { is_youth: boolean },
  signoffs: Set<string>,
  onList: boolean,
): JoinRefusal | null {
  if (!type) return "type";
  if (signoffs.has(type.id)) return "signed-off";
  if (onList) return "already";
  // Youth members can't go on the laser, CNC or saw lists until they're 18 (insurance).
  if (member.is_youth && type.adults_only) return "youth";
  if (!hasOrientation(signoffs)) return "orientation";
  return null;
}

export type WaitlistEntry = {
  id: number;
  position: number;
  member_id: number | null;
  name: string;
  member_no: string | null;
  added_on: string;
  source: "app" | "sheet";
  notes: string | null;
  session_date: string | null;
};

/** One machine's list in order, for staff. Names come from the member record, or the spreadsheet name if unmatched. */
export async function getWaitlist(typeId: string) {
  return query<WaitlistEntry>(
    `select w.id, row_number() over (order by w.added_on, w.id)::int as position, w.member_id,
            coalesce(nullif(trim(m.first_name || ' ' || m.last_name), ''), w.name) as name,
            m.member_no, w.added_on, w.source, w.notes, w.session_date
     from waitlist w left join members m on m.id = w.member_id
     where w.removed_at is null and w.signoff_type = $1
     order by w.added_on, w.id`,
    [typeId],
  );
}
