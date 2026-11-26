# Harbourside Makerspace: problem and recommendation

*As of Nov 25, after the group call and all three one-on-ones (Walt, Theo, Hannah).*

## Who has the problem

- **Hannah Petrie, manager (paid, part-time).** She deals with complaints, the board and insurance. The policy renews on February 1, and the insurer wants to know how members are checked before they use a machine.
- **Theo Okafor, shop coordinator (paid, part-time).** He runs the evenings (Tuesday to Thursday), keeps the incident logbook and the training waiting list, and sorts out booking clashes. Any new tool would "realistically" land on him.
- **Walt Gerrior, training volunteer.** He is the only person who can sign people off on the laser, CNC and table saw.
- **About 140 members, like Jen.** 28 of them are waiting for training right now, and 9 are youth members aged 14 to 17.

## What they experience

- **Untrained people use machines, and nobody can check at the machine.** Theo knows "maybe half" the members by name. The binder is at the front desk, "not by the laser", and it is incomplete. "I never walk anyone over to the binder."
- **Training takes months.** 17 people are waiting for the laser. Walt trains 4 a month, only on Saturday mornings, and not at all from January to March.
- **The rules members see are out of date.** After the March fire, Theo made a rule: after 6 PM nobody runs the laser alone. It is only pinned in a group chat "which nobody reads". The posted sheet is from March 2024 and doesn't spell out the youth machine limits.
- **Booking is messy:** names get wiped, people don't show up, people leave a mess for the next person, and Theo sorts out clashes on the spot. Walt gets interrupted while teaching by people asking whether the laser is free.
- **Hannah hears about problems too late.** "By the time I hear about it, it's days later and there's nothing I can do except send a cranky email."

## The impact

- **Safety:** this year there was a small fire on the laser, a kickback that bruised a hand, PVC cut on the laser (it gives off toxic fumes), a blade guard removed from the saw, and a 16-year-old using the saw while their parent was outside.
- **Insurance:** the honest answer to the insurer today is still "we have a binder", which is incomplete and isn't checked at the machine. The September youth incident broke two insurance conditions: youth can't use the saw, and a parent must be with them the whole visit.
- **Money:** about $2,400 for the fire, plus an insurance claim, a $45 CNC bit, replacement clamps, a hotend and a belt.
- **Staff time:** Theo loses evenings sorting clashes, Hannah handles 31 complaints a year by email, and Walt's teaching gets interrupted.
- **Members:** they wait up to about 8 months for laser training, and their bookings get wiped.

## How often

| What | How often | Source |
|---|---|---|
| Logged incidents | 9 this year, about 1 a month | Logbook |
| Incidents involving someone not signed off on that machine | 6 of 9 | Logbook |
| Incidents caused by booking problems | 0 of 9 | Theo |
| Complaints to Hannah | 31 this year, "a lot of it" the whiteboard, never sorted | Hannah |
| People waiting for training | Laser 17, CNC 6, saw 5 | Waiting list |
| Laser training places | 4 a month, none from January to March | Walt |
| Bookings this week with no matching sign-off | 5 of 15 | Whiteboard compared with binder and notebook |
| Jen's booking wiped | About twice a month | Group call |

## Root cause

1. **Many more people want training than one volunteer can give, so people use machines before they're trained.** Sign-offs went from 40 a year to 109 so far in 2026, and Walt's classes are full. In 3 of the 6 untrained incidents, the initials match someone who was on the waiting list for that exact machine (CNC, laser, CNC). Two untrained incidents happened in January and February, while Walt was away.
2. **Nobody can check sign-off at the machine, and nothing records that a check happened.** The only record is an incomplete binder at the front desk. At least 11 sign-offs never reached it, and first names can't be matched reliably. Theo checks by memory, only when he has time, and nothing is written down when he does. That is why Hannah can only tell the insurer "we have a binder".
3. **The rules aren't where people use the machines.** The evening laser rule is only in a group chat, and the youth machine limits aren't on the posted sheet. This week, someone named Paige is booked on the laser alone on Thursday from 7 to 9, and no Paige is signed off on the laser.
4. **The whiteboard can be wiped and isn't checked.** That drives most of Hannah's complaints: wiped names, no-shows and messes nobody can trace to a booking.

**Booking problems cause complaints, not incidents.** Theo: "None of the nine had anything to do with bookings." Hannah: a good chunk of her complaints is "stuff a proper booking system would sort out on its own."

## The outcome Harbourside wants

- **Hannah:** a better answer for the insurer by February 1, "something that shows people actually get checked before they're on a machine", and fewer complaints landing on her.
- **The board:** a one-page note on what's stored, who can see it and where it lives, before it says yes. Meetings are December 1 and January 5.
- **Walt:** only trained people on his machines, and members who can see for themselves when the laser is free.
- **Theo:** a check he can do in seconds, and upkeep that takes "two minutes, on my phone", on mobile data.
- **What a member must be able to do by Friday:** open a link on their own phone and use it as a Harbourside member, with no setup and no help.

## Options compared

| Option | What it would fix | Why it falls short |
|---|---|---|
| **Do nothing** | Nothing. It costs nothing. | Incidents carry on at about 1 a month, most involving untrained people. Hannah goes into the February renewal with "we have a binder" again. |
| **Use what Harbourside already has** (whiteboard, binder, posted rules, group chat) | Cheap fixes: update the posted sheet with the evening laser rule and youth limits, copy Walt's notebook into the binder, and tidy the waiting list. | It still depends on Theo remembering faces, and it leaves no record that anyone was checked. The binder stays at the front desk, and Theo has said he won't walk people to it. |
| **Buy a tool** | Booking and membership tools are already built and tested. | It must cost $10 a month or less, and only with a board yes. Paid plans and trials that need a card are off limits this week, so it can't be tested before Friday. It would still need Walt's cards typed in, a board note on where its data lives, and to work for Theo in 2 minutes on mobile data. |
| **Build a booking app with email login** | Bookings that can't be wiped, checked against sign-offs. Fixes most of Hannah's complaints. | It stores email addresses and needs a mail server, which adds to the board note and is setup for Rishabh on Friday. |
| **Build a booking app with member number + PIN** (chosen) | Bookings that can't be wiped, checked against sign-offs, with no names on any open page and no email addresses. Blocks youth members from the laser, CNC and saw, and shows the evening laser rule. | It only checks people who book. A check at the machine (QR) is designed but not built yet. |
| **Check-in at the machine, kept in a Google Sheet** | A check at the moment of use, and data the board can see in one spreadsheet. | It doesn't fix the whiteboard bookings behind Hannah's complaints. Considered on Nov 25, then set aside for the database app. |

## Recommendation

**A small booking app on a free database, where members sign in with their member number and a 4-digit PIN.** It is built and deployed (`hb-booking/`).

1. **See what's free, with no sign-in.** Anyone can open the link and see free and booked times for each machine. No names are shown, ever: other people's bookings just say "Booked".
2. **Book only what you're signed off on.** Members sign in with the member number on their card and a PIN. The app only accepts a booking if the member is signed off on that machine.
   - **Youth members** can't book or be signed off on the laser, CNC or saw.
   - **Evening laser bookings** show Theo's rule: after 6 PM, never alone at the laser.
3. **No email.** A member picks their PIN with a one-time setup code that Theo or Hannah makes on the staff page. That's also how a forgotten PIN is reset. There are no email addresses and no mail server.
4. **Two minutes for Theo.** He adds a sign-off from Walt's cards on his phone, searching by member number or name.
5. **Next step: check-in at the machine.** A QR code on each machine, so members check in at the moment of use and every check is saved. This is the strongest answer for the insurer. It is designed but not built.

**Where the data lives:** a Postgres database on a free plan with no card. It holds member number, first name and last name or initial, youth yes or no, the PIN in scrambled form, sign-offs and bookings. This week it holds made-up members only. After the board says yes, it moves to an account Harbourside owns.

See `board-note.md` for the one-page data note, and `handoff.md` for how Theo and Hannah run it.

Also, as no-cost fixes Harbourside can make now: put the evening laser rule and the youth machine limits on the posted sheet, copy Walt's notebook into the record, and remove the duplicate and finished entries from the waiting list.

### Why this beats the other options

- **It answers both kinds of problem.**
  - **Safety:** it stops untrained people booking, which is where 6 of 9 incidents came from.
  - **Complaints:** bookings can't be wiped or double-booked, which was most of Hannah's complaints.
- **It gives Hannah something for the insurer:** every booking is checked against the sign-off list before it is accepted.
- **It is easier for the board to say yes to than email login.** There are no names on open pages, no email addresses, and a youth yes or no instead of birth dates.
- **It works for each person:**
  - **Theo:** a 2-minute job on his phone.
  - **Walt:** he never types anything, and members can see when the laser is free.
  - **Rishabh:** he opens a link and signs in with the demo member shown on the page, with no setup.
- **It's free, and testable this week.** Buying a tool can't be tested this week without a card.

### What this does not fix

- **Training places.** No tool can create more of Walt's time. The biggest cause is 4 laser places a month and none in winter. Recommend to Hannah and the board that they find a second trainer, at least for January to March. They could also look at a session outside Saturday mornings, since 6 people on the list can't do those until December. That is their decision, not something to build.
- **Someone who never books.** The app can't stop a person walking up to a machine. Check-in at the machine would make skipping it visible, and Theo asking "are you booked?" still matters.
- **A guessed PIN.** 4 digits are quick on a phone but not strong. The account locks for 15 minutes after 5 wrong tries.
- **Who is in the building.** There is no sign-in sheet, so nothing shows that a youth member's parent is there the whole visit. It is a question for Hannah and the board.

## What would change this recommendation

- **If the insurer needs proof of something else,** such as a signed record of training, the check log may not be enough. Hannah should check the wording of the renewal question.
- **If the board says no to storing member data** on December 1 or January 5, fall back to a page that shows only free times and the rules, with no member records, and keep sign-offs on paper.
- **If Rishabh can't sign in and book alone on Friday,** the sign-in needs to be simpler before anything else is added.
- **If the insurer wants proof of who actually used a machine,** build the check-in at the machine next.

## Sources

- `discovery/interviews/interview-1.md`: group call with Hannah, Walt, Theo and Jen (Nov 23)
- `discovery/interviews/interview-2-walt.md`: Walt's one-on-one (Nov 24)
- `discovery/interviews/interview-3-theo.md`: Theo's one-on-one (Nov 25)
- `discovery/interviews/interview-4-hannah.md`: Hannah's one-on-one (Nov 25)
- `discovery/files/incident-logbook-2026.txt`: Theo's incident logbook
- `discovery/files/training-waitlist.csv`: Theo's training waiting list
- `discovery/files/signoff-binder-typed.csv`, `signoff-binder-new-pages.png`, `walts-notebook-page.png`: sign-off records
- `discovery/files/whiteboard-this-week.png`: this week's bookings
- `discovery/files/shop-rules-posted.txt`: posted shop rules (March 2024)
- `discovery/harbourside-ground-rules.md`: sprint rules
