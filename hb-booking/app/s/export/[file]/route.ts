import { currentMember } from "@/lib/auth";
import { csvResponse, toCsv } from "@/lib/csv";
import { query } from "@/lib/db";
import { can, ROLES, type Role } from "@/lib/roles";
import { shopNow } from "@/lib/time";

// Downloads for Hannah (admins only). They hold member names, so they never go on an open page.

const yes = (b: boolean) => (b ? "yes" : "no");

async function members() {
  const types = await query<{ id: string; name: string }>("select id, name from signoff_types order by name");
  const rows = await query<{
    member_no: string | null;
    first_name: string;
    last_name: string;
    is_youth: boolean;
    has_pin: boolean;
    role: Role | null;
    signoffs: Record<string, string> | null;
  }>(
    `select m.member_no, m.first_name, m.last_name, m.is_youth, (m.pin_hash is not null) as has_pin, m.role,
            (select json_object_agg(s.signoff_type, coalesce(s.trained_on::text, 'yes'))
             from signoffs s where s.member_id = m.id) as signoffs
     from members m
     where m.status = 'active'
     order by lower(m.last_name), lower(m.first_name)`,
  );
  return toCsv(
    ["Member number", "First name", "Last name", "Youth", "Has PIN", "Staff role", ...types.map((t) => `${t.name} signed off`)],
    rows.map((r) => [
      r.member_no,
      r.first_name,
      r.last_name,
      yes(r.is_youth),
      yes(r.has_pin),
      r.role ? ROLES[r.role].label : "",
      ...types.map((t) => r.signoffs?.[t.id] ?? ""),
    ]),
  );
}

async function signoffs() {
  const rows = await query<{
    member_no: string | null;
    first_name: string;
    last_name: string;
    machine: string;
    trained_on: string | null;
    signed_off_by: string;
    source: string;
    added: string;
  }>(
    `select m.member_no, m.first_name, m.last_name, t.name as machine, s.trained_on, s.signed_off_by, s.source,
            to_char(s.created_at, 'YYYY-MM-DD') as added
     from signoffs s join members m on m.id = s.member_id join signoff_types t on t.id = s.signoff_type
     order by s.trained_on nulls last, lower(m.last_name)`,
  );
  return toCsv(
    ["Member number", "First name", "Last name", "Machine", "Trained on", "Signed off by", "Came from", "Added"],
    rows.map((r) => [
      r.member_no,
      r.first_name,
      r.last_name,
      r.machine,
      r.trained_on,
      r.signed_off_by,
      r.source === "binder" ? "Binder" : "App",
      r.added,
    ]),
  );
}

async function bookings() {
  const rows = await query<{
    booking_date: string;
    start_hour: number;
    end_hour: number;
    machine: string;
    member_no: string | null;
    first_name: string;
    last_name: string;
    signed_off: boolean;
    cancelled: string | null;
    booked_by: string | null;
  }>(
    `select b.booking_date, b.start_hour, b.end_hour, mc.name as machine, m.member_no, m.first_name, m.last_name,
            (mc.signoff_type is null or exists (
               select 1 from signoffs s where s.member_id = b.member_id and s.signoff_type = mc.signoff_type)) as signed_off,
            to_char(b.cancelled_at, 'YYYY-MM-DD') as cancelled,
            case when b.booked_by is null or b.booked_by = b.member_id then 'Member'
                 else 'Staff: ' || bb.first_name || ' ' || bb.last_name end as booked_by
     from bookings b join members m on m.id = b.member_id join machines mc on mc.id = b.machine_id
     left join members bb on bb.id = b.booked_by
     where b.booking_date >= current_date - interval '12 months'
     order by b.booking_date, b.start_hour`,
  );
  const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
  return toCsv(
    ["Date", "Start", "End", "Machine", "Member number", "First name", "Last name", "Signed off on it now", "Cancelled on", "Booked by"],
    rows.map((r) => [
      r.booking_date,
      hh(r.start_hour),
      hh(r.end_hour),
      r.machine,
      r.member_no,
      r.first_name,
      r.last_name,
      yes(r.signed_off),
      r.cancelled,
      r.booked_by,
    ]),
  );
}

const EXPORTS = { members, signoffs, bookings } as const;

export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const member = await currentMember();
  if (!member) return Response.redirect(new URL("/m/login?next=/s/export", request.url), 303);
  if (!can(member.role, "export")) return new Response("Only staff admins can download exports.", { status: 403 });

  const { file } = await params;
  const name = file.replace(/\.csv$/, "");
  if (!Object.hasOwn(EXPORTS, name)) return new Response("Not found", { status: 404 });
  const body = await EXPORTS[name as keyof typeof EXPORTS]();
  return csvResponse(`harbourside-${name}-${shopNow().date}.csv`, body);
}
