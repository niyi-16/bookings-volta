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
| **Build a booking app with accounts** | Bookings that can't be wiped, checked against sign-offs. Fixes most of Hannah's complaints. | It only checks people who book. Logging in by email means storing email addresses and running a mail server, and that is setup for Rishabh on Friday. A database is hard for Harbourside to look after or explain to the board. It is the biggest build. |
| **Build a check-in at the machine, kept in a Google Sheet** | A check at the moment of use, with a dated record of every check. No names on the open page, no email addresses, and data the board can see in one spreadsheet. Shows which machines are in use now. | It doesn't replace the whiteboard for booking ahead, so the complaints about wiped names stay. It can't stop someone who doesn't scan. |

## Recommendation

**Build a check-in at the machine, kept in one Google Sheet that Harbourside will own.**

Each machine gets a printed QR code. Before starting, a member scans it and types their member number. The page answers one question: "Are you signed off on this machine right now?"

1. **Check at the machine:**
   - **Signed off:** the page shows ✅ with that machine's rules (the 2-hour limit, banned materials and never leaving it running).
   - **Not signed off:** it shows ❌ and tells them to ask Theo about the waiting list.
   - **Youth members:** they always get ❌ on the laser, CNC and table saw.
2. **Evening laser rule:** after 6 PM, a laser check also asks for the member number of the second person at the laser. It only shows ✅ if that person is signed off on the laser too. That puts Theo's rule on the screen at the machine instead of in a group chat.
3. **A record of every check:** each check is saved with the member number, machine, date, time and result. This is the "shows people actually get checked" answer Hannah wants for the insurer.
4. **What's free right now:** the open page shows each machine as "free" or "in use now", with no names. A machine counts as in use from a ✅ check until the member taps "Done", or until 2 hours have passed. That answers the question people keep interrupting Walt with.
5. **Two minutes for Theo:** a staff page behind a passcode lets Theo add a sign-off from Walt's cards on his phone, on mobile data, by typing a member number, picking a machine and saving.

**Where the data lives:** one Google Sheet with three tabs: Members, Sign-offs and Check log. The page in front of it is a small Google Apps Script web app attached to the sheet. It is free, and nobody needs a card or an account to use it.

- **This week:** it sits in Dasil's own Google account with made-up members only, so no real member data is stored before the board says yes.
- **After the board says yes:** the sheet moves to a Google account that Harbourside owns, and it is shared with Hannah and Theo only.

See `board-note.md` for the one-page data note, and `handoff.md` for how Theo and Hannah run it.

**Keep the whiteboard for booking ahead for now.** If check-in works, booking ahead can be added later on the same sheet.

Also, as no-cost fixes Harbourside can make now: put the evening laser rule and the youth machine limits on the posted sheet, copy Walt's notebook into the record, and remove the duplicate and finished entries from the waiting list.

### Why this beats the other options

- **It checks at the moment that matters.** 6 of 9 incidents were untrained people, and none were booking problems. A check at the machine reaches people who never book. A booking check doesn't.
- **It gives Hannah something for the insurer:** a dated record of each check made at the machine, not a name written down once.
- **It is easy for the board to say yes to.** There is one spreadsheet in Harbourside's account, no names on any open page, no email addresses, and a youth yes or no instead of birth dates. That answers the "where does the data go" question that sank the kiosk.
- **It works for each person:**
  - **Theo:** a 2-minute job on his phone.
  - **Walt:** he never types anything, and members can see when the laser is free.
  - **Rishabh:** he opens a link, types a demo member number and gets an answer, with no setup.
- **It is a small build.** There are no accounts, no email login and no booking-clash rules, which leaves your hours for cleaning the sign-off data and testing on phones.
- **Harbourside can look after it without you.** If the page ever breaks, the sheet is still the record, and Hannah and Theo can read and edit it in the Sheets app.

### What this does not fix

- **Training places.** No tool can create more of Walt's time. The biggest cause is 4 laser places a month and none in winter. Recommend to Hannah and the board that they find a second trainer, at least for January to March. They could also look at a session outside Saturday mornings, since 6 people on the list can't do those until December. That is their decision, not something to build.
- **Someone who doesn't scan.** The page can't stop a person walking up to a machine. A sign at each machine saying "Scan before you start", and Theo asking "did you scan?", make skipping it visible. Whether that is enough is the main thing Friday tests.
- **Wiped whiteboard bookings.** Booking ahead stays on the whiteboard, so those complaints to Hannah continue until booking is added.
- **Someone typing another member's number.** Without a PIN, the check trusts the number typed. A short PIN can be added later if this turns out to happen.
- **Who is in the building.** There is no sign-in sheet, so nothing shows that a youth member's parent is there the whole visit. It is a question for Hannah and the board.

## What would change this recommendation

- **If the insurer needs proof of something else,** such as a signed record of training, the check log may not be enough. Hannah should check the wording of the renewal question.
- **If the board says no to storing member numbers and check logs** on December 1 or January 5, fall back to QR codes that only show each machine's rules, with no member data, and keep sign-offs on paper.
- **If members don't scan during Friday's test, or find it a hassle,** the check needs to be quicker or tied to something they already do.
- **If wiped bookings turn out to matter more to Hannah than the insurance answer,** add booking ahead to the same sheet before anything else.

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
