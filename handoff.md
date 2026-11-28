# Machine booking: handoff for Hannah and Theo

*Draft, Nov 26, 2026, by Dasil Adam. Fill in the parts in [brackets] after Friday's test.*

## What it is

- **The booking page:** [link]. Anyone can see which times are free. Members sign in with their member number or email, and a 4-digit PIN, to book.
- **Staff pages:** [link]/s. Theo and Hannah sign in the same way, and a staff account also sees these pages.
- **Where the data lives:** a Postgres database at [hosting provider]. The page is hosted at [hosting provider]. Both are on free plans with no card. The account is held by [name].

## Staff roles

| Role | Who | Can |
|---|---|---|
| Admin | Hannah | Everything, plus give or change staff roles and download exports |
| Coordinator | Theo | Add sign-offs, book for members who phone in, register members, make setup codes |
| Trainer | A volunteer who helps with sign-offs | Add sign-offs only |

- **Hannah sets roles** on **Members and PINs**: pick the person, choose their staff role, and save.
- **Nobody can change their own role,** so there's always at least one admin.

## Who does what

| Person | Job | How often |
|---|---|---|
| Theo | Add sign-offs from Walt's cards | Tuesdays, about 2 minutes |
| Theo or Hannah | Make a setup code for a member who forgot their PIN, or whose email isn't on file | When asked |
| Hannah | Register and remove members, set youth yes or no, decide on data questions | When someone joins or leaves |
| Hannah | Hold the hosting account, and answer the insurer | Once a year (renewal on February 1) |
| Walt | Keep writing sign-off cards. He never types anything. | Saturdays |

## For members

1. **Open the link** to see which times are free.
2. **Tap a machine, then sign in** with your member number or email, and your PIN.
   - Leave "Keep me signed in on this phone" ticked, and you stay signed in for 90 days.
   - Untick it on a shared computer.
3. **Pick a time** (2 hours at most) and confirm.
   - You can only book machines you're signed off on.
   - After 6 PM on the laser, a second person signed off on the laser, or Theo, must be at the laser with you.
4. **First time?** Choose "First time here? Set up your PIN", enter your member number and the email the shop has for you, and pick a PIN. No code needed.
5. **Want a different PIN?** Open your account page and use "Change your PIN".
5. **Waiting for laser, saw or CNC training?** Open **Training** and join the list. It shows your place and the Saturday you'll most likely get.
   - You need orientation first, and youth members can't join these lists.
   - When Walt signs you off and Theo types it in, you come off the list on your own.

## Theo: adding a sign-off from Walt's card

1. Open the staff page on your phone. It opens on **Sign-offs**.
2. Search by member number or name, and tap the member. Their sign-off form opens right under their name. Tap them again to close it.
3. Tick every machine on the card (one or more), check the date and trainer, and tap **Add sign-offs**. Machines they already have are ticked and greyed out.

**If you make a mistake,** tap **Undo** next to it under "Added in the app".

The app won't let you sign off a youth member on the laser, CNC or saw.

## Booking for a member who phones or asks at the desk

Coordinators and admins can do this.

1. Go to **Book for a member** and search for the member's number or name. Tap them to open their row.
2. Their upcoming bookings show at the top. Tap **Cancel** on one if they can't make it.
3. Tap the machine. Machines they aren't signed off on are greyed out.
4. Pick the day, the start time and how long, then tap **Book for [name]**.
5. Read the time back to them. On the laser after 6 PM, remind them about the second person.

The member sees it in their account as "Booked for you by [your first name]". The **Bookings** export shows who made each booking.

## Making a setup code (forgotten PIN, or no email on file)

1. Go to **Members and PINs** and search for the member.
2. If they have no member number yet, type it in and tap **Save**.
3. Tap **Make a setup code** and give the member the 6-character code. It shows once, works once, and lasts 7 days.
4. The member goes to "First time here? Set up your PIN" on the sign-in page, then "I have a setup code".

**Locked out?** After 5 wrong PINs, an account is locked for 15 minutes. Wait, or make them a new setup code.

## Theo: filling Walt's Saturday

1. Open **Staff**, then **Training lists**, and pick the machine.
2. The people at the top are next. Tap **Book for Sat, Dec 5** for each, until the session shows 4 of 4 (3 for the CNC). The next person is offered the session after.
3. Someone can't come? Tap **Can't come**. They keep their place on the list.
4. After the Saturday, add the sign-offs from Walt's cards on **Sign-offs**. That takes them off the list. Anyone still showing "Was booked" didn't get signed off: tap **Clear session** so they can be booked again.
5. Someone gave up or left? **Remove…**, then confirm.

## Hannah: members

- **New member:** on **Members and PINs**, fill in "Register a new member": member number, first name, last name or initial, and tick "Youth member" if they're under 18. Then make them a setup code.
- **Member turns 18:** untick "Youth member". They can then go on a training list for the laser, CNC or saw.
- **Member leaves:** their record has to be deleted in the database for now. There's no button for it yet. Ask [whoever holds the hosting account].

## Hannah: exports

On **Export** (admins only), download:

- **Members and sign-offs:** one row per member.
- **Every sign-off:** one row per sign-off.
- **Bookings:** the last 12 months.

They open in Excel or Google Sheets. They hold member names, so keep them like the member list: on your own computer, not posted or forwarded, and delete old copies.

## Hannah: answering the insurer

Every booking is checked against the sign-off list before it's accepted, and nobody who isn't signed off can book a machine. A short answer for the renewal form:

> "Members book the laser, CNC and table saw in an app that only accepts bookings from members signed off on that machine. Youth members can't book those machines at all."

The **Bookings** export backs this up: every booking, with whether the member is signed off on that machine.

## Moving it to Harbourside's own account (after the board says yes)

Ideally this happens on a call with Dasil.

1. **Make the accounts.** Create free accounts on [hosting provider for the database] and [hosting provider for the page] in Harbourside's name. Use an email Harbourside owns, not a personal one.
2. **Move the code and database.** Copy the code and database there, and set `AUTH_SECRET` to a new random value.
3. **Set up the tables.** Run `npm run db:setup`.
4. **Add the people.**
   - Add the real members and sign-offs, using Hannah's member list for the member numbers.
   - Make Hannah the first admin with `npm run staff:add -- <member number> <First> <Last>`. She can then give everyone else their role in the app.
5. **Turn the demo off.** Remove `DEMO_MEMBER_NO` and `DEMO_PIN` so the demo login disappears.
6. **Close the test copy.** Ask Dasil to delete it.

## When something goes wrong

| Problem | What to do |
|---|---|
| The page won't load | Check the hosting dashboard: [link]. Free plans can pause after a quiet spell, and the first visit after that is slow. |
| A member says they're trained but can't book | Search for them on **Sign-offs**. If Walt's card never got typed in, add it. |
| A member forgot their PIN | Make them a new setup code. |
| Someone is booked but never shows up | After 15 minutes the slot is theirs to lose. Staff can cancel it on **Book for a member**. |

## Known limits

- **It can't stop someone who never books.** Theo asking "are you booked?" still matters.
- **Check-in at the machine (a QR code on each machine) isn't built yet.** It's designed, and it's the next step for the insurance answer.
- **It doesn't record whether a youth member's parent is in the building.**
- **Deleting a member still has to be done in the database.**

## Also worth doing

- **Update the posted rules sheet:**
  - the evening laser rule (nobody alone after 6 PM)
  - the youth machine limits
  - laser training is on the first Saturday, not the second
  - replace "Ask Hannah or Kim"
- **Copy Walt's April 18 notebook page** (11 printer sign-offs) into the app.
- **Move the waiting list off the spreadsheet.** Members join it in the app now, and Theo's sheet was imported in its order. Stop adding to the sheet, or the two will drift apart.
  - 11 sheet entries matched nobody in the app (no member with that name). They keep their place by name, and the person takes the entry over when they join under the same name.
  - Theo runs the list on **Training lists** (see below).
- **Ask the board about a second trainer,** at least for January to March.
