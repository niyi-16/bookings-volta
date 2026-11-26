Value
Hours: 4
Notes: Done with Theo and Hannah (Nov 25). 6 of the 9 logbook incidents involved someone not signed off on that machine, and none involved bookings. Hannah's "30" are 31 private complaints, a lot of them whiteboard problems. The real deadline is the insurance renewal on February 1: Hannah wants proof that people "actually get checked before they're on a machine". Direction chosen: a booking app that only accepts bookings from signed-off members, with no names on open pages; check-in at the machine is the next step. Still to test: whether members book instead of using the whiteboard.

Feasibility
Hours: 7
Notes: The booking app (hb-booking) is deployed on a free database. Sign-in is now member number + 4-digit PIN with staff-made setup codes, so there are no email addresses and no mail server. Youth members are blocked from the laser, CNC and saw, and the evening laser rule shows on booking. Tested end to end on a throwaway database. Before Friday: run db:setup and db:demo on the deployed database, set the demo login, and open it on a phone on mobile data. Check-in at the machine (QR) is the stretch goal.

Usability
Hours: 5
Notes: Time Theo's task (add a sign-off from a card) on a phone: it must take under 2 minutes. Have someone sign in with the demo member and book on their own phone, with no help. Jen wasn't called, so Rishabh's Friday test is the main check that a member can use it alone with no setup. Describe early versions to the Harbourside people and listen to how they would use them.

Viability
Hours: 4
Notes: Hannah answered: free, at most $10 a month only with a board yes, nobody named to look after it (it lands on Theo), no names on an open page. Board note (board-note.md) and handoff (handoff.md) now describe the database app; fill in the hosting provider and account holder. Clear the unused email columns before the note says "no email addresses". Raise training capacity with Hannah (17 waiting for the laser, about 8 months, none from January to March), since no tool fixes that.

Top assumptions to test this week
- Most incidents come from people using machines they are not signed off on. (Supported: 6 of 9 in Theo's logbook. Hannah's complaints are mostly booking problems, not incidents.)
- The binder, Walt's notebook and Theo's records can be combined into a reliable list of who is signed off on which machine, within this week. (Open: Theo has no records of his own beyond memory, the binder has no member numbers, and the member list stays with Hannah. The Friday demo uses made-up members.)
- Members will book in the app instead of using the whiteboard. (Open: rests on Friday's test. Check-in at the machine is the next step.)
- Theo will keep typing in Walt's sign-off cards each Tuesday after you leave. (Partly supported: yes, if it takes two minutes on his phone. Hannah confirms it would land on him.)
- Harbourside allows member first names to appear on a link that anyone can open. (Not supported: Hannah isn't comfortable with it and expects the board to say no. The open page shows no names.)
