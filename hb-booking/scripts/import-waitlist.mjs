// Imports Theo's training waiting list (CSV) so people already waiting keep their place.
// Usage: npm run db:import-waitlist -- [path/to/training-waitlist.csv]
//
// The CSV is client data and is never committed; by default it is read from ../discovery/files/.
// It only runs once: if spreadsheet rows were imported before, it stops.
//
// Rules (anything ambiguous is reported, not guessed):
// - A row is matched to a member by member number, then by an exact full name that only one member has.
//   If the name matched and the member has no number yet, the sheet's number is saved on them.
// - Rows that match nobody are kept by name, so they hold their place. When that person joins
//   in the app under the same name, they take the row over.
// - The same person twice for one machine keeps only the earliest row. "Celine L." counts as
//   the same person as an earlier "Celine Langille" on the same list.
// - Youth members and people already signed off on that machine are left out.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { connect } from "./pg.mjs";

const csvPath = path.resolve(process.argv[2] ?? "../discovery/files/training-waitlist.csv");

const MACHINES = {
  laser: ["laser", "laser cutter"],
  cnc: ["cnc", "cnc router", "router"],
  saw: ["table saw", "saw", "ts"],
};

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

const clean = (s) => s.trim().replace(/\s+/g, " ");
const key = (s) => clean(s).toLowerCase();

function machineFor(raw) {
  const k = key(raw);
  return Object.entries(MACHINES).find(([, names]) => names.includes(k))?.[0] ?? null;
}

/** "Celine L." -> { first: "celine", initial: "l" } when the last name is only an initial. */
function initialOnly(name) {
  const m = key(name).match(/^(\S+) ([a-z])\.?$/);
  return m ? { first: m[1], initial: m[2] } : null;
}

const lines = parseCsv(await readFile(csvPath, "utf8"));

const client = connect();
await client.connect();
const report = { imported: 0, matched: 0, unmatched: 0, numbersSaved: [], duplicates: [], youth: [], signedOff: [], unknownMachine: [] };
try {
  const already = await client.query("select count(*)::int n from waitlist where source = 'sheet'");
  if (already.rows[0].n > 0) {
    console.log(`Already imported (${already.rows[0].n} rows from the spreadsheet). Nothing changed.`);
    process.exit(0);
  }
  const members = (
    await client.query(
      `select m.id, m.first_name, m.last_name, m.member_no, m.is_youth,
              coalesce(array_agg(s.signoff_type) filter (where s.signoff_type is not null), '{}') signoffs
       from members m left join signoffs s on s.member_id = m.id
       where m.status = 'active' group by m.id`,
    )
  ).rows;
  const byNo = new Map(members.filter((m) => m.member_no).map((m) => [m.member_no, m]));
  const byName = new Map();
  for (const m of members) {
    const k = key(`${m.first_name} ${m.last_name}`);
    byName.set(k, byName.has(k) ? null : m); // null = more than one member has this name
  }

  const rows = lines
    .map((r) => ({
      date: clean(r.date_added ?? ""),
      name: clean(r.name ?? ""),
      no: clean(r.member_no ?? ""),
      machine: clean(r.machine ?? ""),
      notes: clean(r.notes ?? ""),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  await client.query("begin");
  const kept = []; // { type, memberId, nameKey }
  for (const r of rows) {
    const type = machineFor(r.machine);
    if (!type) { report.unknownMachine.push(`${r.name} (${r.machine})`); continue; }

    const short = initialOnly(r.name);
    if (short && kept.some((k) => k.type === type && k.first === short.first && k.initial === short.initial)) {
      report.duplicates.push(`${r.name}, ${r.machine}, ${r.date}`);
      continue;
    }

    let member = (r.no && byNo.get(r.no)) || null;
    if (!member) {
      const m = byName.get(key(r.name));
      if (m) {
        member = m;
        if (!m.member_no && r.no && !byNo.has(r.no)) {
          await client.query("update members set member_no = $2 where id = $1 and member_no is null", [m.id, r.no]);
          m.member_no = r.no;
          byNo.set(r.no, m);
          report.numbersSaved.push(`${r.name}: ${r.no}`);
        }
      }
    }
    if (member?.is_youth) { report.youth.push(r.name); continue; }
    if (member?.signoffs.includes(type)) { report.signedOff.push(`${r.name}, ${r.machine}`); continue; }

    const nameKey = key(r.name);
    if (kept.some((k) => k.type === type && (member ? k.memberId === member.id : k.nameKey === nameKey))) {
      report.duplicates.push(`${r.name}, ${r.machine}, ${r.date}`);
      continue;
    }
    const [first, ...rest] = nameKey.split(" ");
    kept.push({ type, memberId: member?.id ?? null, nameKey, first, initial: rest.join(" ").charAt(0) });

    await client.query(
      `insert into waitlist (member_id, name, signoff_type, added_on, source, notes)
       values ($1, $2, $3, $4, 'sheet', nullif($5, ''))`,
      [member?.id ?? null, member ? "" : r.name, type, r.date, r.notes],
    );
    report.imported++;
    if (member) report.matched++; else report.unmatched++;
  }
  await client.query("commit");

  const counts = await client.query(
    "select signoff_type, count(*)::int n from waitlist where removed_at is null group by 1 order by 1",
  );
  console.log(`Imported ${report.imported} rows (${report.matched} matched to a member, ${report.unmatched} kept by name only).`);
  console.log("Waiting now:", Object.fromEntries(counts.rows.map((r) => [r.signoff_type, r.n])));
  const list = (label, items) => items.length && console.log(`${label} (${items.length}):\n  ${items.join("\n  ")}`);
  list("Member numbers saved from the sheet", report.numbersSaved);
  list("Left out as duplicates", report.duplicates);
  list("Left out: youth members", report.youth);
  list("Left out: already signed off", report.signedOff);
  list("Left out: unknown machine", report.unknownMachine);
} catch (err) {
  await client.query("rollback").catch(() => {});
  console.error("Import failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
