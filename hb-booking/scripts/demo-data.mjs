// Adds made-up members for testing and Friday's demo. No real member data.
// Usage: npm run db:demo   (safe to re-run: existing demo members are updated, not duplicated)
//
// Set DEMO_MEMBER_NO=1200 and DEMO_PIN=2468 on the server to show the demo login on the
// sign-in page. Remove them before real members use the app.
import { connect } from "./pg.mjs";
import { hashPin } from "./secrets.mjs";

// member_no, first, last, pin, youth, sign-offs
const DEMO = [
  ["1200", "Demo", "Member", "2468", false, ["laser", "printer"]], // the demo login
  ["1201", "Sam", "Demo", "8024", false, ["laser"]], // a second laser person for evenings
  ["1202", "Jordan", "Demo", "1357", true, ["printer"]], // a youth member
  ["1203", "Casey", "Demo", "9753", false, []], // nobody signed them off yet
];

const client = connect();
await client.connect();
try {
  await client.query("begin");
  for (const [no, first, last, pin, youth, signoffs] of DEMO) {
    const res = await client.query(
      `insert into members (first_name, last_name, member_no, pin_hash, is_youth, status, notes)
       values ($1, $2, $3, $4, $5, 'active', 'Demo member (made up)')
       on conflict (member_no) where member_no is not null
       do update set first_name = excluded.first_name, last_name = excluded.last_name,
                     pin_hash = excluded.pin_hash, is_youth = excluded.is_youth, status = 'active',
                     pin_failures = 0, pin_locked_until = null
       returning id`,
      [first, last, no, hashPin(pin), youth],
    );
    const id = res.rows[0].id;
    for (const type of signoffs) {
      await client.query(
        `insert into signoffs (member_id, signoff_type, signed_off_by, trained_on, source, notes)
         values ($1, $2, 'Walt', current_date, 'app', 'Demo sign-off')
         on conflict (member_id, signoff_type) do nothing`,
        [id, type],
      );
    }
    console.log(`Member ${no}  PIN ${pin}  ${first} ${last}${youth ? " (youth)" : ""}  sign-offs: ${signoffs.join(", ") || "none"}`);
  }
  await client.query("commit");
} catch (err) {
  await client.query("rollback");
  console.error("Demo data failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
