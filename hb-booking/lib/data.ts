import "server-only";
import { query } from "./db";
import type { Role } from "./roles";
import type { OpeningHours } from "./time";

export type Machine = {
  id: string;
  name: string;
  signoff_type: string | null;
  signoff_name: string | null;
  max_hours: number;
  safety_note: string | null;
  /** Youth members can't book it until they're 18. */
  adults_only: boolean;
  /** From this hour, nobody runs it alone. */
  not_alone_from: number | null;
};

export type Booking = {
  id: number;
  machine_id: string;
  member_id: number;
  booking_date: string;
  start_hour: number;
  end_hour: number;
  first_name: string;
  last_name: string;
};

export type Member = {
  id: number;
  first_name: string;
  last_name: string;
  member_no: string | null;
  is_youth: boolean;
  has_pin: boolean;
  status: string;
  role: Role | null;
};

const MEMBER_COLS = "m.id, m.first_name, m.last_name, m.member_no, m.is_youth, (m.pin_hash is not null) as has_pin, m.status, m.role";

export function displayName(m: { first_name: string; last_name: string }) {
  const initial = m.last_name.trim().replace(/\.$/, "").charAt(0);
  return initial ? `${m.first_name} ${initial.toUpperCase()}.` : m.first_name;
}

export function fullName(m: { first_name: string; last_name: string }) {
  return `${m.first_name} ${m.last_name}`.trim();
}

const MACHINE_COLS = `m.id, m.name, m.signoff_type, t.name as signoff_name, m.max_hours, m.safety_note,
  coalesce(t.adults_only, false) as adults_only, m.not_alone_from`;

/** Whether this member may book this machine, and if not, why. */
export function canUse(machine: Machine, member: { is_youth: boolean } | null, signoffs: Set<string>) {
  if (member?.is_youth && machine.adults_only) return { ok: false as const, why: "youth" as const };
  if (machine.signoff_type && !signoffs.has(machine.signoff_type)) return { ok: false as const, why: "signoff" as const };
  return { ok: true as const };
}

export async function getMachines() {
  return query<Machine>(
    `select ${MACHINE_COLS}
     from machines m left join signoff_types t on t.id = m.signoff_type
     where m.active order by m.sort, m.name`,
  );
}

export async function getMachine(id: string) {
  const rows = await query<Machine>(
    `select ${MACHINE_COLS}
     from machines m left join signoff_types t on t.id = m.signoff_type
     where m.active and m.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function getSignoffTypes() {
  return query<{ id: string; name: string; adults_only: boolean }>(
    "select id, name, adults_only from signoff_types order by name",
  );
}

export async function getOpeningHours(): Promise<OpeningHours> {
  const rows = await query<{ weekday: number; open_hour: number; close_hour: number }>(
    "select weekday, open_hour, close_hour from opening_hours",
  );
  return Object.fromEntries(rows.map((r) => [r.weekday, { open: r.open_hour, close: r.close_hour }]));
}

const BOOKING_COLS = `b.id, b.machine_id, b.member_id, b.booking_date, b.start_hour, b.end_hour, m.first_name, m.last_name`;

export async function getBookingsOn(date: string, machineId?: string) {
  return query<Booking>(
    `select ${BOOKING_COLS} from bookings b join members m on m.id = b.member_id
     where b.cancelled_at is null and b.booking_date = $1 and ($2::text is null or b.machine_id = $2)
     order by b.start_hour`,
    [date, machineId ?? null],
  );
}

export async function getUpcomingBookingsFor(memberId: number, today: string, hour: number) {
  return query<Booking & { machine_name: string }>(
    `select ${BOOKING_COLS}, mc.name as machine_name
     from bookings b join members m on m.id = b.member_id join machines mc on mc.id = b.machine_id
     where b.cancelled_at is null and b.member_id = $1
       and (b.booking_date > $2 or (b.booking_date = $2 and b.end_hour > $3))
     order by b.booking_date, b.start_hour`,
    [memberId, today, hour],
  );
}

export async function getBooking(id: number) {
  const rows = await query<
    Booking & { machine_name: string; not_alone_from: number | null; cancelled_at: string | null; booked_by_name: string | null }
  >(
    `select ${BOOKING_COLS}, mc.name as machine_name, mc.not_alone_from, b.cancelled_at, bb.first_name as booked_by_name
     from bookings b join members m on m.id = b.member_id join machines mc on mc.id = b.machine_id
     left join members bb on bb.id = b.booked_by and b.booked_by <> b.member_id
     where b.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function getMember(id: number) {
  const rows = await query<Member>(`select ${MEMBER_COLS} from members m where m.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function getMemberSignoffs(memberId: number) {
  const rows = await query<{ signoff_type: string }>(
    "select signoff_type from signoffs where member_id = $1",
    [memberId],
  );
  return new Set(rows.map((r) => r.signoff_type));
}

export type MemberResult = Member & { signoffs: string[] };

export async function searchMembers(q: string, limit = 8) {
  const term = q.trim();
  if (!term) return [];
  return query<MemberResult>(
    `select ${MEMBER_COLS},
            coalesce(array_agg(t.name order by t.name) filter (where t.name is not null), '{}') as signoffs
     from members m
     left join signoffs s on s.member_id = m.id
     left join signoff_types t on t.id = s.signoff_type
     where m.status = 'active'
       and ((m.first_name || ' ' || m.last_name) ilike '%' || $1 || '%' or m.member_no = $1)
     group by m.id
     order by lower(m.first_name), lower(m.last_name)
     limit $2`,
    [term, limit],
  );
}

export async function getRecentSignoffs(limit = 12) {
  return query<{
    id: number;
    member_id: number;
    first_name: string;
    last_name: string;
    type_name: string;
    signed_off_by: string;
    trained_on: string | null;
    created_at: string;
  }>(
    `select s.id, s.member_id, m.first_name, m.last_name, t.name as type_name, s.signed_off_by, s.trained_on, s.created_at
     from signoffs s join members m on m.id = s.member_id join signoff_types t on t.id = s.signoff_type
     where s.source = 'app'
     order by s.created_at desc limit $1`,
    [limit],
  );
}
