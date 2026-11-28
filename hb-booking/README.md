# Harbourside Bookings

Anyone can see when each machine is free. Members sign in with their member number and a PIN, and can book only machines they're signed off on. Staff add Walt's sign-off cards so the list stays current.

## Setup

```bash
cp .env.example .env        # Postgres details and AUTH_SECRET (escape "$" as "\$")
npm install
npm run db:setup            # creates/updates tables, machines, rules and opening hours (safe to re-run)
npm run db:demo             # made-up members for testing and the Friday demo (safe to re-run)
npm run db:import-waitlist  # optional, once: Theo's training waiting list, in its order
npm run staff:add -- 9001 Hannah Petrie   # first staff account (admin); prints a setup code for their PIN
npm run dev                 # http://localhost:3000
```

`npm run db:import-binder` still exists, but it loads real member names from the binder. Don't run it against a database the public can reach until the board has approved storing member data.

### Loading Hannah's member list

Load the binder first, then the member list. Each one is safe to re-run.

```bash
npm run db:import-binder                 # sign-offs from the binder (creates members by name)
npm run db:import-members                # DRY RUN: prints what it would do, saves nothing
npm run db:import-members -- --apply     # saves it
```

`member-list.csv` columns go here:

| List column | Goes to |
| --- | --- |
| `member_no`, `first_name`, `last_name` | `members.member_no`, `first_name`, `last_name` |
| `membership` | `members.is_youth` (youth = yes; adult and family = no) |
| `status` | `members.status`. Lapsed members are kept but can't sign in or book |
| `joined` | `members.created_at` |
| `birth_year` | `members.birth_year` (year only; the list has no full dates) |
| `orientation_done` | a `signoffs` row of type `orientation` (source `list`) |
| `email` | `members.email` (staff contact only; the app sends no email) |
| `phone`, `linked_to` | not stored. The parent link is only used for warnings |

- **Matching:** members are matched by number, then by exact name (binder members without a number get the number).
- **Short binder names:** names like "Chloe S." or "F. Silva" that fit exactly one person on the list are merged into that person. Their sign-offs, waiting-list places and bookings move over.
- **Left for you:** short names that fit two people, and number/name clashes, are listed for you to fix by hand.
- **Deleted members:** running both commands again brings back deleted members and their binder sign-offs. Sign-offs added in the app, waiting-list places and bookings of a deleted member can only come back from a database backup.

## Sign-in

- **Members sign in with their member number or email, plus a 4-digit PIN.** No email is sent and there is no mail server. An email shared by two members can't be used to sign in; they use their number.
- **The PIN is stored scrambled** (scrypt with a salt), never as typed.
- **5 wrong PINs lock the account for 15 minutes.** An unknown number or email gets the same "don't match" answer as a wrong PIN. Emails are never put in page URLs.
- **"Keep me signed in on this phone"** lasts 90 days. Unticked, the session ends when the browser closes (at most 12 hours).
- **First time, no staff needed:** at `/m/setup` the member enters their member number and the email on file, then picks a PIN. This only works while the account has no PIN, so knowing someone's email can't take over an account in use. Wrong emails count towards the same 5-try lock.
- **Forgotten PIN:** staff make a one-time **setup code** on `/s/members` (6 characters, 7 days, 5 tries). The member enters it at `/m/setup` ("I have a setup code") with their number or email and picks a new PIN. Setting a PIN signs them out everywhere else.
- **Change PIN:** signed-in members change it on their account page (`/m/login`) with their current PIN. Their other devices are signed out.
- **PINs like 1234 or 0000 are refused.**
- **Staff are members with a `role`.** They sign in the same way and also see `/s`.

## Staff roles

| Role | Who | Can |
| --- | --- | --- |
| Admin | Hannah | Everything below, plus assign staff roles and download exports |
| Coordinator | Theo | Sign-offs, booking for members (phone or desk), register members, member numbers and youth flag, setup codes |
| Trainer | A volunteer | Add and undo sign-offs only |

- **Assigning roles:** admins assign them on `/s/members` (pick a member, then "Staff role"). Nobody can change their own role, so there's always an admin left.
- **Adding staff from the command line:** `npm run staff:add -- <number> [First] [Last] [--role=coordinator]`. The default role is admin.
- **Server-side checks:** every staff page and action checks the role on the server (`requireStaff(next, permission)`), not just the menu.
- **Older accounts:** staff accounts made before roles existed become admins when `db:setup` runs.

## Booking for a member

`/s/book` (coordinator and admin) lets staff book or cancel for a member who phones or asks at the desk.

- **Not real impersonation:** staff never sign in as the member.
- **Same rules:** the booking goes through the same `placeBooking()` checks as a member's own booking (`lib/booking.ts`): sign-off, youth, opening hours, max length, no double-booking.
- **Recorded:** `bookings.booked_by` holds the staff member's id. The member's booking page says "Booked for you by …", and the bookings export has a "Booked by" column.

## Training waiting list

Walt trains on one Saturday a month, taking people from the list in order. `/m/training` lets members join and see their place.

- **Schedule:** `signoff_types.training_saturday` and `training_places`, set by `db:setup` (laser: 1st Saturday, 4 places; saw: 2nd, 4; CNC: 3rd, 3). No sessions from January to March (`NO_TRAINING_MONTHS` in `lib/training.ts`).
- **Place and likely session:** place = order of `(added_on, id)`. The likely session counts each session's places, so place 6 with 4 places is the second session. It assumes everyone ahead goes, so it's an estimate.
- **Who can join (checked on the server, `joinRefusal()`):** signed-in members with orientation, not youth for adults-only machines, not already signed off, not already on that list. Orientation counts as done if they have an "Orientation" sign-off, or any sign-off at all.
- **Coming off:** a member can leave. When staff add a sign-off, the member comes off that list.
- **Theo's spreadsheet:** `npm run db:import-waitlist` copies it once, keeping its order. It matches rows by member number, then by a name only one member has, saves the sheet's member number on name matches, and leaves out duplicates, youth members and people already signed off. Rows that match nobody keep their place by name, and a member who joins with the same name takes the row over.
- **Staff view (`/s/training`, coordinator and admin):** a dropdown picks the machine, and two icons switch between a list view (cards, best on a phone) and a table view (`?view=table`; the table scrolls sideways on a phone, with # and name kept in place). Each list is in order, with member number, date joined and Theo's notes. "Book for Sat, Dec 5" gives someone a place at the first session that still has room (`waitlist.session_date`), and the server refuses a full session or a date that isn't one of the next three sessions. "Can't come" clears the place, and the member keeps their spot on the list. "Remove…" takes them off (`removed_why = 'staff'`). After a session date passes, a booked entry shows "Was booked": add the sign-off, or clear it.
- **Members see it too:** a booked member's Training page says "You have a place on Saturday, Dec 5 at 10 am".
- **Not built yet:** linking a sheet entry that matched nobody to a member by hand, and reordering the list.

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
| `/m/training` | Anyone | Waiting counts, next sessions, likely session if you join now. Signed in: join, leave, your place |
| `/m/login` | Member | Sign in with member number + PIN; account and sign out |
| `/m/setup` | Member | Pick a PIN with a setup code |
| `/m/machines/[id]/confirm` | Member | Summary + safety rules, confirm |
| `/m/bookings/[id]` | Member | Confirmation, cancel |
| `/s` | Any staff role | Add and undo sign-offs (search by name or member number) |
| `/s/book` | Coordinator, Admin | Book or cancel a machine for a member who phoned in |
| `/s/training` | Coordinator, Admin | Training lists in order: book places at the next Saturday, clear them, remove people |
| `/s/members` | Coordinator, Admin | Register members, set member number and youth flag, make setup codes. Admin: staff roles |
| `/s/export` | Admin | Download CSVs: members and sign-offs, every sign-off, bookings |

## How it's built

- Next.js 16 App Router with Cache Components. Data is read fresh per request inside `<Suspense>`.
- Mutations are Server Actions in `app/actions.ts` and `app/s/actions.ts`. Forms work without client JavaScript, except the setup-code form, which shows the new code once and never puts it in a URL.
- Postgres via `pg`. Schema in `db/schema.sql`. A `bookings_no_overlap` exclusion constraint makes double-booking impossible, even if two people tap at once. `PG_POOL_MAX` sets the pool size (default 10).
- Styling: `app/globals.css` wipes Tailwind's default palette and defines the Harbourside tokens (rose, leaf, ink), with light and dark modes.

## Not production-ready yet

- **Old columns are still there.** `email_verified_at` and the `login_codes` table from the old email login are unused. `email` now holds addresses from the member list.
- **Binder data needs checking.** Binder members have no member numbers. Staff add them on `/s/members`, and names written with initials ("Chloe S.") were imported as separate members, so check them with Theo.
- **Hours and limits need confirming.** Opening hours and the 2-hour limit come from the whiteboard. Confirm them with Hannah.
- **Check-in at the machine (QR) isn't built yet.**
