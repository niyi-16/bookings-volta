# Harbourside Bookings

Members see when each machine is free and book it, but only machines they're signed off on.
Staff add Walt's sign-off cards so the list stays current.

## Setup

```bash
cp .env.example .env        # fill in the Postgres details (escape "$" as "\$")
npm install
npm run db:setup            # creates tables, machines and opening hours (safe to re-run)
npm run db:import-binder    # optional: imports ../discovery/files/signoff-binder-typed.csv
npm run dev                 # http://localhost:3000
```

## Pages

| Path | Who | What |
| --- | --- | --- |
| `/me` | Member | Find your name once; the device remembers you |
| `/` | Member | Day tabs, machine cards with free times, your bookings, whole-shop board (tablet/desktop) |
| `/machines/[id]` | Member | Hour slots, pick a length (max 2 h), book |
| `/machines/[id]/confirm` | Member | Summary + safety rules, confirm |
| `/bookings/[id]` | Member | Confirmation, cancel |
| `/staff` | Staff | Find a member, add a sign-off, add a new member, undo |

## How it's built

- Next.js 16 App Router with Cache Components. Data is read fresh per request inside `<Suspense>`.
- Mutations are Server Actions in `app/actions.ts`. Forms work without client JavaScript.
- Postgres via `pg`. Schema in `db/schema.sql`. A `bookings_no_overlap` exclusion constraint makes double-booking impossible, even if two people tap at once.
- Styling: `app/globals.css` wipes Tailwind's default palette and defines the Harbourside tokens (rose, leaf, ink), with light and dark modes.

## Not production-ready yet

- **No real login.** Members pick their name, and `/staff` is open to anyone with the link.
- Binder names written with initials ("Chloe S.") are imported as separate members. Check them with Theo.
- Opening hours and the 2-hour limit come from the whiteboard. Confirm them with Hannah.
