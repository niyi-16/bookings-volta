type Cell = string | number | boolean | null | undefined;

function cell(value: Cell) {
  let s = value === null || value === undefined ? "" : String(value);
  // Stop spreadsheets from running a cell as a formula (=, +, -, @).
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV text that Excel and Google Sheets open with accents intact (UTF-8 with a BOM). */
export function toCsv(header: string[], rows: Cell[][]) {
  return "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function csvResponse(filename: string, body: string) {
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
