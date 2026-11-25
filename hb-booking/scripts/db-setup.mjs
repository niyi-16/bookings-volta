// Creates the tables and seeds machines and opening hours.
// Usage: npm run db:setup
import { readFile } from "node:fs/promises";
import { connect } from "./pg.mjs";

const SIGNOFF_TYPES = [
  ["laser", "Laser cutter"],
  ["cnc", "CNC router"],
  ["saw", "Table saw"],
  ["printer", "3D printers"],
];

const MACHINES = [
  // id, name, signoff_type, max_hours, safety_note, sort
  ["laser", "Laser cutter", "laser", 2, "No PVC or vinyl in the laser. Ask staff if you're not sure what a material is.", 1],
  ["cnc", "CNC router", "cnc", 2, null, 2],
  ["saw", "Table saw", "saw", 2, "Sweep the floor around the saw when you're done.", 3],
  ["printer-a", "3D printer A", "printer", 2, null, 4],
  ["printer-b", "3D printer B", "printer", 2, null, 5],
];

// From the shop whiteboard: Tue–Thu evenings and Saturday daytime.
const HOURS = [
  [2, 17, 21],
  [3, 17, 21],
  [4, 17, 21],
  [6, 10, 16],
];

const client = connect();
await client.connect();
try {
  await client.query("begin");
  await client.query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));

  for (const [id, name] of SIGNOFF_TYPES) {
    await client.query(
      "insert into signoff_types (id, name) values ($1, $2) on conflict (id) do update set name = excluded.name",
      [id, name],
    );
  }
  for (const m of MACHINES) {
    await client.query(
      `insert into machines (id, name, signoff_type, max_hours, safety_note, sort)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (id) do nothing`,
      m,
    );
  }
  for (const h of HOURS) {
    await client.query(
      "insert into opening_hours (weekday, open_hour, close_hour) values ($1, $2, $3) on conflict (weekday) do nothing",
      h,
    );
  }
  await client.query("commit");

  const { rows } = await client.query(
    "select (select count(*) from machines) machines, (select count(*) from members) members, (select count(*) from signoffs) signoffs, (select count(*) from bookings) bookings",
  );
  console.log("Database ready:", rows[0]);
} catch (err) {
  await client.query("rollback");
  console.error("Setup failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
