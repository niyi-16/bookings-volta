# Machine check-in: handoff for Hannah and Theo

*Draft, Nov 25, 2026, by Dasil Adam. The links and account names in [brackets] get filled in once the check-in is built and tested on Friday.*

## What it is

- **The sheet:** one Google Sheet holds everything, in three tabs: **Members**, **Sign-offs** and **Check log**.
- **The check-in page:** a small script attached to the sheet. Each machine has a QR code that opens it.
  - **Members' link:** [link]
  - **Staff page:** [link] (needs the staff passcode)
  - **The sheet:** [link]

The sheet is the record. If the page ever stops working, everything is still in the sheet.

## Who does what

| Person | Job | How often |
|---|---|---|
| Theo | Add sign-offs from Walt's cards | Tuesdays, about 2 minutes |
| Theo | Ask "did you scan?" when he sees someone at a machine | Evenings |
| Hannah | Add and remove members, and decide on data questions | When someone joins or leaves |
| Hannah | Own the Google account, and send the check log to the insurer | Once a year (renewal on February 1) |
| Walt | Keep writing sign-off cards. He never types anything. | Saturdays |

## For members

1. Scan the QR code on the machine.
2. Type your member number.
3. If you see ✅, read the rules for that machine and start. Tap **Done** when you finish.
4. If you see ❌, don't use the machine. Ask Theo about the waiting list.

**After 6 PM on the laser:** the page asks for the member number of the second person at the laser with you. You only get ✅ if they are signed off on the laser too.

## Theo: adding a sign-off from Walt's card

1. Open the staff page on your phone and enter the passcode.
2. Type the member number from the card.
3. Pick the machine, check the date, and tap **Save**.

If the card has a name but no member number, look the person up on the Members tab. If they aren't there, ask Hannah to add them first.

**If you make a mistake,** open the sheet and fix or delete that row on the Sign-offs tab. Never edit the Check log, because it is the record for the insurer.

## Hannah: members

- **New member:** add a row on the Members tab: member number, first name and last initial, and youth yes or no.
- **Member leaves:** delete their rows on Members and Sign-offs. Their old check-log rows are removed automatically after 12 months, or whatever period the board sets.
- **Member turns 18:** change youth to "no". They can then join a training list for the laser, CNC or saw.

## Hannah: answering the insurer

Download the Check log tab (File, then Download). It shows every check with the date, time, machine and result. A short summary works on the renewal form, for example: "Members check in at each machine with their member number before use. In [period] there were [number] checks, and [number] people were turned away because they weren't signed off."

## Moving it to Harbourside's account (one time, after the board says yes)

Ideally this happens on a call with Dasil. Do these steps in order.

1. Sign in to the Google account Harbourside owns: [account].
2. Open Dasil's test sheet (Dasil shares it with that account), then choose **File, then Make a copy**. The script comes with the copy.
3. In the copy, open **Extensions, then Apps Script**. Choose **Deploy, then New deployment, then Web app**. Set **Execute as: Me** and **Who has access: Anyone**. This creates a new members' link.
4. Set the staff passcode again, and turn the monthly check-log clean-up back on. Neither of these comes with the copy.
5. Delete the made-up test members, then add the real members and sign-offs. Use the member list to match binder names to member numbers.
6. **Print the QR codes only now.** They must point to the new link, because the old test link stops being used.
7. Share the sheet with Theo. Ask Dasil to delete the test copy.

## When something goes wrong

| Problem | What to do |
|---|---|
| The page won't load | Check the sheet directly to see whether someone is signed off. If it stays down, open Apps Script and check the deployment is still active. |
| A member gets ❌ but says they're trained | Check the Sign-offs tab. If the card never got typed in, add it. If the sign-off is only in the old binder, add it from there. |
| Someone forgot the staff passcode | Hannah sets a new one in Apps Script, under Project settings, then Script properties. |
| A machine shows "in use" but nobody is on it | It clears on its own after 2 hours. |
| Someone used another member's number | Note it in the logbook. If it happens more than once, ask Dasil or a volunteer to add a short PIN. |

## Known limits

- **It can't stop someone who doesn't scan.** That's why the "Scan before you start" sign and Theo's question matter.
- **The whiteboard still handles booking ahead.** Booking can be added to the same sheet later.
- **It doesn't record whether a youth member's parent is in the building.**

## Also worth doing

- **Update the posted rules sheet:**
  - the evening laser rule (nobody alone after 6 PM)
  - the youth machine limits
  - laser training is on the first Saturday, not the second
  - replace "Ask Hannah or Kim"
- **Copy Walt's April 18 notebook page** (11 printer sign-offs) into the Sign-offs tab.
- **Tidy the waiting list:** remove duplicate entries and people who are already trained.
- **Ask the board about a second trainer,** at least for January to March.
