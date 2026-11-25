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
