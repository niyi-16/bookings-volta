// Imports the typed sign-off binder (CSV) into members + signoffs.
// Usage: npm run db:import-binder -- [path/to/signoff-binder-typed.csv]
//
// The CSV is client data and is never committed; by default it is read from
// ../discovery/files/. Re-running is safe: existing sign-offs are left alone.
//
// Cleaning rules (conservative on purpose; anything ambiguous is reported, not guessed):
// - "Last, First" is flipped to "First Last". Initials like "F. Silva" or "Uma S." are kept as written.
// - Machine spellings (TS, LC, 3DP, big laser, router, ...) map to one of four sign-off types.
// - Initials of trainers (WG, W.G., T.O.) map to their names.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { connect } from "./pg.mjs";

const csvPath = path.resolve(process.argv[2] ?? "../discovery/files/signoff-binder-typed.csv");

const MACHINE_ALIASES = {
  laser: ["laser", "laser cutter", "big laser", "lc"],
  cnc: ["cnc", "cnc router", "router"],
  saw: ["ts", "table saw", "saw"],
  printer: ["3d printer", "3d printers", "3dp", "printer", "printers"],
};
const TRAINER_ALIASES = { wg: "Walt", "w.g.": "Walt", walt: "Walt", kim: "Kim", theo: "Theo", "t.o.": "Theo" };
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows.filter((r) => r.some((f) => f.trim()));
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

function machineType(raw) {
  const key = raw.toLowerCase().trim();
  return Object.keys(MACHINE_ALIASES).find((t) => MACHINE_ALIASES[t].includes(key)) ?? null;
}

function splitName(raw) {
  let name = raw.replace(/\s+/g, " ").trim();
  if (name.includes(",")) {
    const [last, first] = name.split(",").map((s) => s.trim());
    name = `${first} ${last}`;
  }
  const parts = name.split(" ");
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
}

function parseDate(raw) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const m = raw.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4})$/);
  if (m && MONTHS[m[1].toLowerCase()]) {
    return `${m[3]}-${String(MONTHS[m[1].toLowerCase()]).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  }
  return null;
}

const rows = parseCsv(await readFile(csvPath, "utf8"));
const skipped = [];
const client = connect();
await client.connect();
let membersCreated = 0, signoffsAdded = 0;

try {
  await client.query("begin");
  const memberIds = new Map();
  const existing = await client.query("select id, first_name, last_name from members");
  for (const m of existing.rows) memberIds.set(`${m.first_name}|${m.last_name}`.toLowerCase(), m.id);

  for (const [i, r] of rows.entries()) {
    const type = machineType(r.machine ?? "");
    const { first, last } = splitName(r.name ?? "");
    if (!type || !first) {
      skipped.push(`line ${i + 2}: ${JSON.stringify(r)} (${!type ? "unknown machine" : "no name"})`);
      continue;
    }
    const key = `${first}|${last}`.toLowerCase();
    let memberId = memberIds.get(key);
    if (!memberId) {
      const res = await client.query(
        "insert into members (first_name, last_name) values ($1, $2) returning id",
        [first, last],
      );
      memberId = res.rows[0].id;
      memberIds.set(key, memberId);
      membersCreated++;
    }
    const trainer = TRAINER_ALIASES[(r.signed_off_by ?? "").toLowerCase()] ?? r.signed_off_by ?? "";
    const res = await client.query(
      `insert into signoffs (member_id, signoff_type, signed_off_by, trained_on, notes, source)
       values ($1, $2, $3, $4, $5, 'binder')
       on conflict (member_id, signoff_type) do nothing`,
      [memberId, type, trainer, parseDate(r.date ?? ""), r.notes || null],
    );
    signoffsAdded += res.rowCount;
  }
  await client.query("commit");
  console.log(`Read ${rows.length} rows from ${csvPath}`);
  console.log(`Members created: ${membersCreated}. Sign-offs added: ${signoffsAdded}. Skipped: ${skipped.length}.`);
  for (const s of skipped) console.log("  skipped", s);
  console.log("Note: names written with initials (e.g. 'Chloe S.') are kept separate. Check possible duplicates with Theo before relying on them.");
} catch (err) {
  await client.query("rollback");
  console.error("Import failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
