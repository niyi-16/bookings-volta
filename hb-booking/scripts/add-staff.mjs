// Makes someone a staff member (creating their account if needed), so they can use /s.
// Usage: npm run staff:add -- theo@example.org Theo Okafor
import { connect } from "./pg.mjs";

const [email, first = "", ...rest] = process.argv.slice(2);
const last = rest.join(" ");
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Usage: npm run staff:add -- <email> [First] [Last]");
  process.exit(1);
}

const client = connect();
await client.connect();
try {
  const e = email.trim().toLowerCase();
  const existing = await client.query("select id from members where lower(email) = $1", [e]);
  if (existing.rowCount) {
    await client.query("update members set is_staff = true, status = 'active' where id = $1", [existing.rows[0].id]);
    console.log(`${e} is now staff.`);
  } else {
    if (!first || !last) {
      console.error("No account with that email yet. Add a first and last name to create one.");
      process.exitCode = 1;
    } else {
      await client.query(
        "insert into members (first_name, last_name, email, status, is_staff) values ($1, $2, $3, 'active', true)",
        [first, last, e],
      );
      console.log(`Created staff account for ${first} ${last} <${e}>.`);
    }
  }
} finally {
  await client.end();
}
