// Imports Hannah's member list (CSV) into members, and orientation dates into signoffs.
// Usage: npm run db:import-members -- [path/to/member-list.csv] [--apply]
//
// Without --apply it is a dry run: it prints what it would do and changes nothing.
// The CSV is client data and is never committed; by default it is read from ../discovery/files/.
// Re-running is safe: it updates the same people instead of adding them twice.
//
// Column mapping
//   member_no         -> members.member_no (the match key)
//   first_name        -> members.first_name
//   last_name         -> members.last_name
//   membership        -> members.is_youth (youth = yes; adult and family = no)
//   status            -> members.status (active, or lapsed: kept, but can't sign in or book)
//   joined            -> members.created_at ("member since")
//   orientation_done  -> signoffs row: type 'orientation', trained_on = that date, source 'list'
//   email             -> members.email (for staff to contact members; the app sends no email)
//   phone             -> NOT stored
//   birth_year        -> members.birth_year (also used to warn about youth mismatches)
//   linked_to         -> NOT stored (the parent's member number); used to warn about missing parents
//
// Matching, in order (anything ambiguous is reported, not guessed):
//   1. Same member number.
//   2. Same full name, exactly one member with that name, and they have no number yet
//      (people created from the binder). The list's number is saved on them.
//   3. Otherwise a new member is created.
//   4. Binder records with a shortened name ("Chloe S.", "F. Silva") that fit exactly one person
//      on the list are merged into that person: sign-offs, waiting-list places and bookings move
//      over, then the short record is removed. Shortened names that fit two people are reported.
// A member whose number matches but whose name is different is reported and left alone.
// Members in the database that aren't on the list (staff, demo accounts) are listed and left alone.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { connect } from "./pg.mjs";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const csvPath = path.resolve(args.find((a) => !a.startsWith("--")) ?? "../discovery/files/member-list.csv");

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
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.replace(/^﻿/, "").trim(), (r[i] ?? "").trim()])));
}

const clean = (s) => (s ?? "").trim().replace(/\s+/g, " ");
const nameKey = (first, last) => `${clean(first)} ${clean(last)}`.toLowerCase();
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const thisYear = new Date().getFullYear();

const lines = parseCsv(await readFile(csvPath, "utf8"));
const problems = [];
const list = lines
  .map((r, i) => ({
    line: i + 2,
    no: clean(r.member_no),
    first: clean(r.first_name),
    last: clean(r.last_name),
    youth: clean(r.membership).toLowerCase() === "youth",
    membership: clean(r.membership).toLowerCase(),
    status: clean(r.status).toLowerCase(),
    joined: clean(r.joined),
    orientation: clean(r.orientation_done),
    birthYear: Number(clean(r.birth_year)) || null,
    linkedTo: clean(r.linked_to),
    email: clean(r.email).toLowerCase(),
  }))
  .filter((r) => {
    const bad =
      !/^[0-9A-Za-z-]{1,12}$/.test(r.no) ? "bad member number"
      : !r.first ? "no first name"
      : !["active", "lapsed"].includes(r.status) ? `unknown status "${r.status}"`
      : !["adult", "family", "youth"].includes(r.membership) ? `unknown membership "${r.membership}"`
      : r.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email) ? `bad email "${r.email}"`
      : r.joined && !isDate(r.joined) ? `bad joined date "${r.joined}"`
      : r.orientation && !isDate(r.orientation) ? `bad orientation date "${r.orientation}"`
      : null;
    if (bad) problems.push(`line ${r.line}: ${bad}, skipped`);
    return !bad;
  });

// Checks on the list itself.
const seenNo = new Set();
const listNos = new Set(list.map((r) => r.no));
const byListNo = new Map(list.map((r) => [r.no, r]));
const warnings = [];
for (const r of list) {
  if (seenNo.has(r.no)) problems.push(`line ${r.line}: member number ${r.no} appears twice; only the first is used`);
  seenNo.add(r.no);
  if (r.birthYear && r.youth && thisYear - r.birthYear >= 18) warnings.push(`${r.no} ${r.first} ${r.last}: youth, but born ${r.birthYear} (18 or over now?)`);
  if (r.birthYear && !r.youth && thisYear - r.birthYear < 18) warnings.push(`${r.no} ${r.first} ${r.last}: not youth, but born ${r.birthYear}`);
  if (r.youth && r.birthYear && r.birthYear + 18 === thisYear + 1) warnings.push(`${r.no} ${r.first} ${r.last}: youth, turns 18 next year (untick "Youth member" then)`);
  if (r.youth && r.linkedTo && !listNos.has(r.linkedTo)) warnings.push(`${r.no} ${r.first} ${r.last}: linked parent ${r.linkedTo} isn't on the list`);
  if (r.youth && r.linkedTo && byListNo.get(r.linkedTo)?.status === "lapsed") warnings.push(`${r.no} ${r.first} ${r.last}: linked parent ${r.linkedTo} has lapsed`);
}

const client = connect();
await client.connect();
const report = { created: [], byNumber: 0, changed: [], byName: [], nameClash: [], orientation: 0, notOnList: [], merged: [], ambiguous: [], unknown: [] };

/** "Chloe S." -> first "chloe", last initial "s"; "F. Silva" -> first initial "f", last "silva". */
function shortForm(first, last) {
  const f = clean(first).toLowerCase(), l = clean(last).toLowerCase();
  const m1 = l.match(/^([a-z])\.?$/);
  if (m1 && f.length > 1) return (r) => r.first.toLowerCase() === f && r.last.toLowerCase().startsWith(m1[1]);
  const m2 = f.match(/^([a-z])\.?$/);
  if (m2 && l) return (r) => r.first.toLowerCase().startsWith(m2[1]) && r.last.toLowerCase() === l;
  return null;
}
try {
  const members = (await client.query("select id, member_no, first_name, last_name, status, is_youth, birth_year, email, role from members")).rows;
  const byNo = new Map(members.filter((m) => m.member_no).map((m) => [m.member_no, m]));
  const byName = new Map();
  for (const m of members) {
    const k = nameKey(m.first_name, m.last_name);
    byName.set(k, byName.has(k) ? null : m); // null = more than one member has this name
  }
  const hasOrientation = new Set(
    (await client.query("select member_id from signoffs where signoff_type = 'orientation'")).rows.map((r) => r.member_id),
  );

  await client.query("begin");
  const used = new Set();
  const idForNo = new Map();
  for (const r of list) {
    if (used.has(r.no)) continue;
    used.add(r.no);
    const label = `${r.no} ${r.first} ${r.last}`;
    let m = byNo.get(r.no);

    if (m && nameKey(m.first_name, m.last_name) !== nameKey(r.first, r.last)) {
      report.nameClash.push(`${r.no}: database has "${m.first_name} ${m.last_name}", list has "${r.first} ${r.last}" (left alone)`);
      continue;
    }
    if (m) {
      report.byNumber++;
      const changes = [];
      if (r.email && m.email !== r.email) changes.push(`email ${m.email ?? "none"} -> ${r.email}`);
      if (r.birthYear && m.birth_year !== r.birthYear) changes.push(`birth year ${m.birth_year ?? "none"} -> ${r.birthYear}`);
      if (m.is_youth !== r.youth) changes.push(`youth ${m.is_youth ? "yes" : "no"} -> ${r.youth ? "yes" : "no"}`);
      // Never reactivate or deactivate a staff account from the list.
      if (m.status !== r.status && !m.role) changes.push(`status ${m.status} -> ${r.status}`);
      if (changes.length) report.changed.push(`${label}: ${changes.join(", ")}`);
    } else {
      const candidate = byName.get(nameKey(r.first, r.last));
      if (candidate && !candidate.member_no) {
        m = candidate;
        report.byName.push(`${label} (was in the database without a number)`);
      }
    }

    if (m) {
      await client.query(
        `update members set member_no = coalesce(member_no, $2), is_youth = $3,
                status = case when role is null then $4 else status end,
                created_at = coalesce($5::date::timestamptz, created_at),
                birth_year = coalesce($6, birth_year),
                email = coalesce(nullif($7, ''), email)
         where id = $1`,
        [m.id, r.no, r.youth, r.status, r.joined || null, r.birthYear, r.email],
      );
    } else {
      const res = await client.query(
        `insert into members (first_name, last_name, member_no, is_youth, status, created_at, birth_year, email)
         values ($1, $2, $3, $4, $5, coalesce($6::date::timestamptz, now()), $7, nullif($8, '')) returning id`,
        [r.first, r.last, r.no, r.youth, r.status, r.joined || null, r.birthYear, r.email],
      );
      m = { id: res.rows[0].id };
      report.created.push(`${label}${r.status === "lapsed" ? " (lapsed)" : ""}`);
    }

    idForNo.set(r.no, m.id);
    if (r.orientation && !hasOrientation.has(m.id)) {
      await client.query(
        `insert into signoffs (member_id, signoff_type, signed_off_by, trained_on, source)
         values ($1, 'orientation', '', $2, 'list') on conflict (member_id, signoff_type) do nothing`,
        [m.id, r.orientation],
      );
      report.orientation++;
    }
  }
  // Step 4: merge shortened binder names into the one list member they fit.
  const matchedIds = new Set(idForNo.values());
  for (const m of members) {
    if (m.member_no || m.role || matchedIds.has(m.id)) continue;
    const fits = shortForm(m.first_name, m.last_name);
    const short = `${m.first_name} ${m.last_name}`.trim();
    if (!fits) {
      report.unknown.push(short);
      continue;
    }
    const candidates = list.filter(fits);
    if (candidates.length !== 1) {
      (candidates.length ? report.ambiguous : report.unknown).push(
        candidates.length ? `${short}: could be ${candidates.map((c) => `${c.no} ${c.first} ${c.last}`).join(" or ")}` : short,
      );
      continue;
    }
    const target = idForNo.get(candidates[0].no);
    if (!target) continue;
    await client.query(
      `insert into signoffs (member_id, signoff_type, signed_off_by, trained_on, notes, source, created_at)
       select $2, signoff_type, signed_off_by, trained_on, notes, source, created_at from signoffs where member_id = $1
       on conflict (member_id, signoff_type) do nothing`,
      [m.id, target],
    );
    await client.query(
      `update waitlist w set member_id = $2 where w.member_id = $1 and not exists (
         select 1 from waitlist x where x.member_id = $2 and x.signoff_type = w.signoff_type and x.removed_at is null)`,
      [m.id, target],
    );
    await client.query("update bookings set member_id = $2 where member_id = $1", [m.id, target]);
    await client.query("delete from members where id = $1", [m.id]);
    report.merged.push(`"${short}" -> ${candidates[0].no} ${candidates[0].first} ${candidates[0].last}`);
  }

  for (const m of members) {
    if (m.member_no && !listNos.has(m.member_no)) {
      report.notOnList.push(`${m.member_no} ${m.first_name} ${m.last_name}${m.role ? ` (staff: ${m.role})` : ""}`);
    }
  }
  await client.query(apply ? "commit" : "rollback");

  const show = (title, items) => items.length && console.log(`\n${title} (${items.length}):\n  ${items.join("\n  ")}`);
  console.log(apply ? "APPLIED. These changes are saved." : "DRY RUN. Nothing was saved. Add --apply to save.");
  console.log(`Read ${lines.length} rows from ${csvPath}`);
  console.log(`Matched by member number: ${report.byNumber}. Matched by name: ${report.byName.length}. New: ${report.created.length}. Orientation dates added: ${report.orientation}.`);
  show("New members (not in the database, e.g. deleted)", report.created);
  show("Matched by name, member number added", report.byName);
  show("Changed from the list", report.changed);
  show("Shortened binder names merged into a list member", report.merged);
  show("Shortened names that fit more than one member (left as they are; fix by hand)", report.ambiguous);
  show("In the database without a number and not on the list (left alone)", report.unknown);
  show("Number matches but name doesn't (check by hand)", report.nameClash);
  show("In the database with a number, but not on the list (left alone)", report.notOnList);
  show("Skipped rows", problems);
  show("Worth checking", warnings);
} catch (err) {
  await client.query("rollback").catch(() => {});
  console.error("Import failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
