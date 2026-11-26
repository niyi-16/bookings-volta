// Creates the tables and seeds machines and opening hours.
// Usage: npm run db:setup
import { readFile } from "node:fs/promises";
import { connect } from "./pg.mjs";

// id, name, adults_only (youth members can't use it until they're 18)
const SIGNOFF_TYPES = [
  ["laser", "Laser cutter", true],
  ["cnc", "CNC router", true],
  ["saw", "Table saw", true],
  ["printer", "3D printers", false],
  ["orientation", "Orientation", false],
];

// Walt's Saturday training (from Walt): which Saturday of the month, and how many places.
const TRAINING = [
  ["laser", 1, 4],
  ["saw", 2, 4],
  ["cnc", 3, 3],
];

// Machines nobody may run alone from this hour (Theo's rule since the March fire).
const NOT_ALONE_FROM = [["laser", 18]];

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

  for (const [id, name, adultsOnly] of SIGNOFF_TYPES) {
    await client.query(
      `insert into signoff_types (id, name, adults_only) values ($1, $2, $3)
       on conflict (id) do update set name = excluded.name, adults_only = excluded.adults_only`,
      [id, name, adultsOnly],
    );
  }
  for (const [id, saturday, places] of TRAINING) {
    await client.query(
      "update signoff_types set training_saturday = $2, training_places = $3 where id = $1 and training_saturday is null",
      [id, saturday, places],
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
  for (const [id, hour] of NOT_ALONE_FROM) {
    await client.query("update machines set not_alone_from = $2 where id = $1 and not_alone_from is null", [id, hour]);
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
