# Harbourside Bookings

Members see when each machine is free and book it, but only machines they're signed off on.
Staff add Walt's sign-off cards so the list stays current.

## Setup

```bash
cp .env.example .env        # Postgres + SMTP details (escape "$" as "\$")
npm install
npm run db:setup            # creates/updates tables, machines and opening hours (safe to re-run)
npm run db:import-binder    # optional: imports ../discovery/files/signoff-binder-typed.csv
npm run staff:add -- theo@example.org Theo Okafor   # first staff account
npm run dev                 # http://localhost:3000
```

Without `SMTP_HOST`, login codes are printed to the dev server console. Production refuses to start a login without it.

## Accounts

- Members log in with **email + a 6-digit code** emailed to them (10-minute expiry, 5 tries, one code per minute).
- **Self sign-up** (`/m/join`): confirm email with a code, then the account waits for staff approval.
- **Staff registration** (`/s/members`): add an email to someone already on the list (e.g. from the binder), or register someone new. Active right away.
- When approving a sign-up, staff can mark it as the **same person** as an existing binder record so their sign-offs carry over.
- Staff are members with `is_staff`. Add them with `npm run staff:add`.

## Pages

| Path | Who | What |
| --- | --- | --- |
| `/m/login`, `/m/verify` | Member | Log in with an emailed code; account and log out |
| `/m/join` | Member | Self sign-up (needs staff approval) |
| `/m` | Member | Day tabs, machine cards with free times, your bookings, whole-shop board (tablet/desktop) |
| `/m/machines/[id]` | Member | Hour slots, pick a length (max 2 h), book |
| `/m/machines/[id]/confirm` | Member | Summary + safety rules, confirm |
| `/m/bookings/[id]` | Member | Confirmation, cancel |
| `/s` | Staff | Add and undo sign-offs |
| `/s/members` | Staff | Approve or decline sign-ups, register members |

## How it's built

- Next.js 16 App Router with Cache Components. Data is read fresh per request inside `<Suspense>`.
- Mutations are Server Actions in `app/actions.ts`. Forms work without client JavaScript.
- Postgres via `pg`. Schema in `db/schema.sql`. A `bookings_no_overlap` exclusion constraint makes double-booking impossible, even if two people tap at once.
- Styling: `app/globals.css` wipes Tailwind's default palette and defines the Harbourside tokens (rose, leaf, ink), with light and dark modes.

## Not production-ready yet

- Binder names written with initials ("Chloe S.") are imported as separate members. Check them with Theo.
- Opening hours and the 2-hour limit come from the whiteboard. Confirm them with Hannah.
