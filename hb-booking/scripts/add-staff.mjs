// Gives someone a staff role (creating their account if needed) and prints a setup code
// so they can pick a PIN. Staff sign in like members and also see the staff pages.
//
// Usage: npm run staff:add -- <member number> [First] [Last] [--role=admin|coordinator|trainer]
// The default role is admin, so the very first staff account can assign everyone else's role
// on the Members and PINs page.
import { connect } from "./pg.mjs";
import { makeSetupCode } from "./secrets.mjs";

const ROLES = ["admin", "coordinator", "trainer"];
const args = process.argv.slice(2);
const roleArg = args.find((a) => a.startsWith("--role="));
const role = roleArg ? roleArg.slice("--role=".length) : "admin";
const [memberNo, first = "", ...rest] = args.filter((a) => !a.startsWith("--"));
const last = rest.join(" ");
if (!memberNo || !/^[0-9A-Za-z-]{1,12}$/.test(memberNo) || !ROLES.includes(role)) {
  console.error("Usage: npm run staff:add -- <member number> [First] [Last] [--role=admin|coordinator|trainer]");
  process.exit(1);
}

const client = connect();
await client.connect();
try {
  const existing = await client.query("select id, first_name from members where member_no = $1", [memberNo]);
  let id = existing.rows[0]?.id;
  if (id) {
    await client.query("update members set role = $2, is_staff = true, status = 'active' where id = $1", [id, role]);
    console.log(`Member ${memberNo} (${existing.rows[0].first_name}) is now staff: ${role}.`);
  } else if (!first || !last) {
    console.error("No member with that number yet. Add a first and last name to create one.");
    process.exitCode = 1;
  } else {
    const res = await client.query(
      `insert into members (first_name, last_name, member_no, status, is_staff, role)
       values ($1, $2, $3, 'active', true, $4) returning id`,
      [first, last, memberNo, role],
    );
    id = res.rows[0].id;
    console.log(`Created staff account for ${first} ${last}, member ${memberNo}: ${role}.`);
  }
  if (id) {
    const code = await makeSetupCode(client, id);
    console.log(`Setup code: ${code} (works once, for 7 days).`);
    console.log(`Go to /m/setup, enter member number ${memberNo} and this code, and pick a PIN.`);
  }
} finally {
  await client.end();
}
