# Machine booking: data note for the board

*Draft for Hannah Petrie to bring to the board meeting on December 1, 2026. Prepared by Dasil Adam, Nov 26, 2026. Fill in the parts in [brackets] before the meeting.*

## What it is

A web page that works on any phone.

- **Anyone can see which times each machine is free.** No sign-in, no names.
- **Members sign in with their member number or email, and a 4-digit PIN,** to book. The first time, they set their own PIN by entering their member number and the email the shop has for them.
- **Members can only book machines they're signed off on.** Youth members can't book the laser, CNC or table saw.
- **The page shows the evening laser rule** when someone books the laser after 6 PM.
- **Theo adds new sign-offs from Walt's cards on his phone.**

**Why now:** the insurance renewal on February 1 asks how Harbourside checks that a member is trained before they use a machine. Last time the answer was "we have a binder". This app checks every booking against the sign-off list before it accepts it.

## What is stored

| What | Details | Why |
|---|---|---|
| Members | Member number, first name and last name or initial, email address, youth (yes or no), birth year for youth members, PIN stored scrambled | To sign in, to block youth members from the laser, CNC and saw, to know when a youth member turns 18, and so staff can contact members |
| Sign-offs | Member, machine, date, who signed them off | To answer "is this person signed off?" |
| Training waiting list | Member, machine, the date they joined, the Saturday session staff gave them a place at. For entries copied from Theo's spreadsheet that matched nobody: the name as Theo wrote it | So members can join the list and see their place, and so the order of the list is kept |
| Bookings | Member, machine, date and hours, when a booking was cancelled, and which staff member made it if they booked for the member | To stop double-booking, to show which times are taken, and to show who booked on a member's behalf |

**Not stored:** phone numbers, home addresses, full birth dates, photos or payment details. PINs are scrambled, so nobody can read them back, not even staff.

## Who can see it

- **Anyone with the link, including the public:** which times are free or booked, and the machine rules. No names and no member numbers.
- **Anyone, on the Training page:** how many people are waiting for each machine. No names.
- **A signed-in member:** their own bookings, their own sign-offs and their own place on a training list. Other people's bookings only show as "Booked".
- **Staff, by role:** members' names, member numbers and sign-offs, on staff pages that need a staff sign-in.
  - **Trainers** can only add sign-offs.
  - **Coordinators (Theo)** can also see the training lists with names and member numbers, and book or cancel for a member who phones in, register members and make setup codes.
  - **Admins (Hannah)** can also give staff roles and download the lists.
- **Exports:** only admins can download the member, sign-off and booking lists as spreadsheet files. A downloaded file is then on that person's computer, so it should be kept like the member list is today.
- **Whoever holds the hosting account:** the database itself. Today that is [Dasil Adam's own account, test data only]. After a yes, it should be an account Harbourside owns.

## Where it lives

- **The database:** a Postgres database at [hosting provider], in [country or region], on a free plan with no card.
- **The page:** hosted at [hosting provider] on a free plan.
- **Nothing is sent anywhere else.** The app sends no emails or texts, and has no tracking or advertising tools. Email addresses are stored only so staff can contact members.
- **During this week's test,** it holds made-up members only. No real member data goes in until the board says yes.

## How long it is kept

- **Members and sign-offs:** for as long as the person is a member. When someone leaves, staff delete their record.
- **Bookings:** 12 months, which covers one insurance year. Then they're deleted. **The board sets this period.**

## Youth members

- **Their record is a youth yes or no, plus their birth year** from the member list, so staff know when they turn 18. No full birth date.
- **The app won't book a youth member on the laser, CNC or table saw,** and staff can't sign them off on those machines. This matches the insurance condition.
- **It does not record whether their parent is present.** There is no sign-in sheet today either.

## Cost and upkeep

- **Cost:** $0 a month on free plans. There is no card and no paid plan.
- **Upkeep:** Theo adds sign-offs from Walt's cards on Tuesdays, about 2 minutes on his phone. New members set their own PIN. When someone forgets theirs, Theo or Hannah makes them a one-time setup code.
- **Account and data decisions:** these stay with Hannah.

## Limits

- **It can't physically stop someone using a machine.** It only checks people who book.
- **A 4-digit PIN is fairly easy to guess,** so the app locks an account for 15 minutes after 5 wrong tries.
- **The real member list has to be built first.** The binder has names but no member numbers, so Hannah would match them once, using the member list she keeps.

## What the board is asked to decide on December 1

1. **Storage:** may Harbourside store the three things in the table above, at the provider named above?
2. **Account:** which account should own the hosting, and who looks after it?
3. **Bookings:** is 12 months the right time to keep bookings?

If the answer is no, the fallback is a page that shows only the free times and the rules, with no member data, and sign-offs stay on paper.
