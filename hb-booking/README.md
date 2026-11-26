# Harbourside Bookings

Anyone can see when each machine is free. Members sign in with their member number and a PIN, and can book only machines they're signed off on. Staff add Walt's sign-off cards so the list stays current.

## Setup

```bash
cp .env.example .env        # Postgres details and AUTH_SECRET (escape "$" as "\$")
npm install
npm run db:setup            # creates/updates tables, machines, rules and opening hours (safe to re-run)
npm run db:demo             # made-up members for testing and the Friday demo (safe to re-run)
npm run staff:add -- 9001 Hannah Petrie   # first staff account (admin); prints a setup code for their PIN
npm run dev                 # http://localhost:3000
```

`npm run db:import-binder` still exists, but it loads real member names from the binder. Don't run it against a database the public can reach until the board has approved storing member data.

## Sign-in

- **Members sign in with member number + 4-digit PIN.** No email is stored or sent, and there is no mail server.
- **The PIN is stored scrambled** (scrypt with a salt), never as typed.
- **5 wrong PINs lock the account for 15 minutes.** An unknown member number gets the same "don't match" answer as a wrong PIN.
- **"Keep me signed in on this phone"** lasts 90 days. Unticked, the session ends when the browser closes (at most 12 hours).
- **First time, or a forgotten PIN:** staff make a one-time **setup code** on `/s/members` (6 characters, 7 days, 5 tries). The member enters it at `/m/setup` with their member number and picks a PIN. Setting a PIN signs them out everywhere else.
- **PINs like 1234 or 0000 are refused.**
- **Staff are members with a `role`.** They sign in the same way and also see `/s`.

## Staff roles

| Role | Who | Can |
| --- | --- | --- |
| Admin | Hannah | Everything below, plus assign staff roles and download exports |
| Coordinator | Theo | Sign-offs, register members, member numbers and youth flag, setup codes |
| Trainer | A volunteer | Add and undo sign-offs only |

- **Assigning roles:** admins assign them on `/s/members` (pick a member, then "Staff role"). Nobody can change their own role, so there's always an admin left.
- **Adding staff from the command line:** `npm run staff:add -- <number> [First] [Last] [--role=coordinator]`. The default role is admin.
- **Server-side checks:** every staff page and action checks the role on the server (`requireStaff(next, permission)`), not just the menu.
- **Older accounts:** staff accounts made before roles existed become admins when `db:setup` runs.

## Exports (admins only)

`/s/export` has three CSV downloads, which open in Excel, Numbers or Google Sheets:

- **Members and sign-offs:** one row per member.
- **Every sign-off:** one row per sign-off.
- **Bookings:** the last 12 months, with whether the member is signed off on that machine.

The files hold names, so they're only served to admins, never cached, and cells that look like spreadsheet formulas are neutralised.
- **Demo login:** set `DEMO_MEMBER_NO` and `DEMO_PIN` (from `npm run db:demo`) and the sign-in page shows them. Remove both before real members use the app.

## Shop rules in the app

- **No names on member pages.** Other people's bookings show as "Booked".
- **Youth members** (`is_youth`) can't book or be signed off on sign-off types marked `adults_only` (laser, CNC, saw). The data holds a yes or no only, never an age.
- **Evening laser rule:** `machines.not_alone_from` (18 for the laser). The machine page always shows the rule. The confirm and booked pages show it again when the booking runs past that hour.

## Pages

| Path | Who | What |
| --- | --- | --- |
| `/m` | Anyone | Day tabs, machine cards with free times, whole-shop board. Signed in: your bookings and sign-off badges |
| `/m/machines/[id]` | Anyone | Hour slots and rules. Signed in and signed off: pick a length (max 2 h) and book |
| `/m/login` | Member | Sign in with member number + PIN; account and sign out |
| `/m/setup` | Member | Pick a PIN with a setup code |
| `/m/machines/[id]/confirm` | Member | Summary + safety rules, confirm |
| `/m/bookings/[id]` | Member | Confirmation, cancel |
| `/s` | Any staff role | Add and undo sign-offs (search by name or member number) |
| `/s/members` | Coordinator, Admin | Register members, set member number and youth flag, make setup codes. Admin: staff roles |
| `/s/export` | Admin | Download CSVs: members and sign-offs, every sign-off, bookings |

## How it's built

- Next.js 16 App Router with Cache Components. Data is read fresh per request inside `<Suspense>`.
- Mutations are Server Actions in `app/actions.ts` and `app/s/actions.ts`. Forms work without client JavaScript, except the setup-code form, which shows the new code once and never puts it in a URL.
- Postgres via `pg`. Schema in `db/schema.sql`. A `bookings_no_overlap` exclusion constraint makes double-booking impossible, even if two people tap at once. `PG_POOL_MAX` sets the pool size (default 10).
- Styling: `app/globals.css` wipes Tailwind's default palette and defines the Harbourside tokens (rose, leaf, ink), with light and dark modes.

## Not production-ready yet

- **Old columns are still there.** The `email` columns and `login_codes` table from the old email login are unused. Clear any emails in them before the board note says "no email addresses".
- **Binder data needs checking.** Binder members have no member numbers. Staff add them on `/s/members`, and names written with initials ("Chloe S.") were imported as separate members, so check them with Theo.
- **Hours and limits need confirming.** Opening hours and the 2-hour limit come from the whiteboard. Confirm them with Hannah.
- **Check-in at the machine (QR) isn't built yet.**
