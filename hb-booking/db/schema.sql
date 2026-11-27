-- Harbourside booking schema. Safe to run more than once.

create extension if not exists btree_gist;

-- What a member has to be signed off on (one sign-off can cover several machines,
-- e.g. "3D printers" covers printer A and printer B).
create table if not exists signoff_types (
  id   text primary key,
  name text not null
);

create table if not exists machines (
  id            text primary key,
  name          text not null,
  signoff_type  text references signoff_types(id),   -- null = no sign-off needed
  max_hours     smallint not null default 2 check (max_hours between 1 and 12),
  safety_note   text,
  sort          smallint not null default 0,
  active        boolean not null default true
);

-- 0 = Sunday ... 6 = Saturday. A missing weekday means the shop is closed.
create table if not exists opening_hours (
  weekday    smallint primary key check (weekday between 0 and 6),
  open_hour  smallint not null check (open_hour between 0 and 23),
  close_hour smallint not null check (close_hour between 1 and 24),
  check (close_hour > open_hour)
);

create table if not exists members (
  id         serial primary key,
  first_name text not null,
  last_name  text not null default '',
  notes      text,
  created_at timestamptz not null default now()
);
create index if not exists members_name_idx on members (lower(first_name), lower(last_name));

create table if not exists signoffs (
  id            serial primary key,
  member_id     integer not null references members(id) on delete cascade,
  signoff_type  text not null references signoff_types(id),
  signed_off_by text not null default '',
  trained_on    date,
  notes         text,
  source        text not null default 'app',   -- 'app' or 'binder'
  created_at    timestamptz not null default now(),
  unique (member_id, signoff_type)
);

-- Bookings are whole hours on a local date, so there are no time-zone surprises.
-- The exclusion constraint makes double-booking impossible at the database level.
create table if not exists bookings (
  id           serial primary key,
  machine_id   text not null references machines(id),
  member_id    integer not null references members(id) on delete cascade,
  booking_date date not null,
  start_hour   smallint not null,
  end_hour     smallint not null,
  created_at   timestamptz not null default now(),
  cancelled_at timestamptz,
  check (start_hour >= 0 and end_hour <= 24 and end_hour > start_hour),
  constraint bookings_no_overlap exclude using gist (
    machine_id with =,
    booking_date with =,
    int4range(start_hour, end_hour) with &&
  ) where (cancelled_at is null)
);
create index if not exists bookings_date_idx on bookings (booking_date) where cancelled_at is null;
create index if not exists bookings_member_idx on bookings (member_id) where cancelled_at is null;

-- ---------- Accounts ----------
-- Members log in with their email and a one-time code sent to it.
-- status: unverified (self sign-up, email not confirmed yet)
--         pending    (email confirmed, waiting for staff approval)
--         active     (can log in and book)
--         rejected   (staff declined the sign-up)
alter table members add column if not exists email text;
alter table members add column if not exists email_verified_at timestamptz;
alter table members add column if not exists is_staff boolean not null default false;
alter table members add column if not exists status text not null default 'active'
  check (status in ('unverified', 'pending', 'active', 'rejected'));
create unique index if not exists members_email_key on members (lower(email)) where email is not null;

create table if not exists login_codes (
  id         serial primary key,
  email      text not null,
  code_hash  text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  attempts   smallint not null default 0,
  used_at    timestamptz
);
create index if not exists login_codes_email_idx on login_codes (lower(email), created_at desc);

create table if not exists sessions (
  token_hash text primary key,
  member_id  integer not null references members(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists sessions_member_idx on sessions (member_id);

-- ---------- Member number + PIN sign-in (replaces the emailed codes) ----------
-- Members sign in with the member number on their card and a 4-digit PIN.
-- The PIN is stored scrambled (scrypt), never as typed. Staff hand out one-time
-- setup codes so a member can pick a PIN the first time, or after forgetting it.
alter table members add column if not exists member_no text;
create unique index if not exists members_member_no_key on members (member_no) where member_no is not null;
alter table members add column if not exists pin_hash text;
alter table members add column if not exists pin_failures smallint not null default 0;
alter table members add column if not exists pin_locked_until timestamptz;
-- Youth members (14 to 17). The youth flag drives the machine rules; birth_year (below) is kept for staff.
alter table members add column if not exists is_youth boolean not null default false;

create table if not exists setup_codes (
  id         serial primary key,
  member_id  integer not null references members(id) on delete cascade,
  code_hash  text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  attempts   smallint not null default 0,
  used_at    timestamptz
);
create index if not exists setup_codes_member_idx on setup_codes (member_id, created_at desc);

-- ---------- Shop rules ----------
-- Youth members can't use these machines until they're 18 (an insurance condition).
alter table signoff_types add column if not exists adults_only boolean not null default false;
-- From this hour, nobody runs the machine alone (Theo's laser rule since the March fire).
alter table machines add column if not exists not_alone_from smallint check (not_alone_from between 0 and 24);

-- ---------- Staff roles ----------
-- admin:       everything, plus staff roles and the exports (Hannah)
-- coordinator: sign-offs, members and setup codes (Theo)
-- trainer:     add sign-offs only
-- No role = an ordinary member. is_staff is kept in step with role for older code.
alter table members add column if not exists role text check (role in ('admin', 'coordinator', 'trainer'));
-- Staff made before roles existed become admins, so someone can still assign roles.
update members set role = 'admin' where is_staff and role is null;

-- Staff booking for a member who phoned in: who made the booking (null = the member did).
alter table bookings add column if not exists booked_by integer references members(id) on delete set null;

-- ---------- Training waiting list ----------
-- Walt trains a few people from the list on one Saturday a month, in list order.
-- training_saturday: which Saturday of the month (1 = first). Null = no waiting list
-- (3D printers and orientation are done by Theo on any open evening).
alter table signoff_types add column if not exists training_saturday smallint check (training_saturday between 1 and 5);
alter table signoff_types add column if not exists training_places smallint check (training_places between 1 and 20);
alter table signoff_types add column if not exists training_hour smallint not null default 10 check (training_hour between 0 and 23);

-- One row per person waiting for one machine. Place in the queue = order of (added_on, id).
-- member_id is null for rows from Theo's spreadsheet that couldn't be matched to a member;
-- they keep their place, and a member with the same name takes the row over when they join.
create table if not exists waitlist (
  id            serial primary key,
  member_id     integer references members(id) on delete cascade,
  name          text not null default '',      -- only for unmatched spreadsheet rows
  signoff_type  text not null references signoff_types(id),
  added_on      date not null default current_date,
  source        text not null default 'app' check (source in ('app', 'sheet')),
  notes         text,
  created_at    timestamptz not null default now(),
  removed_at    timestamptz,
  removed_why   text check (removed_why in ('trained', 'left', 'staff')),
  check (member_id is not null or name <> '')
);
create unique index if not exists waitlist_one_per_member
  on waitlist (member_id, signoff_type) where removed_at is null and member_id is not null;
create index if not exists waitlist_queue_idx on waitlist (signoff_type, added_on, id) where removed_at is null;

-- Staff mark who has a place at a Saturday session. Null = not booked into one yet.
-- If they miss it, staff clear the mark and the member keeps their place on the list.
alter table waitlist add column if not exists session_date date;

-- Members from Hannah's list whose membership has lapsed: kept for history, but they
-- can't sign in or book until staff set them back to active.
alter table members drop constraint if exists members_status_check;
alter table members add constraint members_status_check
  check (status in ('unverified', 'pending', 'active', 'rejected', 'lapsed'));

-- Birth year from Hannah's member list (it only has the year, never a full date).
-- Filled for youth members, so staff can see when someone turns 18. The youth flag still drives the rules.
alter table members add column if not exists birth_year smallint check (birth_year between 1900 and 2100);
