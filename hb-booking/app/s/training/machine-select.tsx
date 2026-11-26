"use client";

/**
 * Machine picker for the training lists. It's a plain GET form, so it works without JavaScript
 * (the Show button); with JavaScript, picking a machine loads it straight away.
 */
export function MachineSelect({
  options,
  selected,
  view,
}: {
  options: { id: string; label: string }[];
  selected: string;
  view: string;
}) {
  return (
    <form action="/s/training" method="get" className="machine-select">
      <label htmlFor="machine-select" className="label">Machine</label>
      <div style={{ display: "flex", gap: 8 }}>
        <select
          id="machine-select"
          name="type"
          className="input"
          defaultValue={selected}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>{o.label}</option>
          ))}
        </select>
        {view !== "list" && <input type="hidden" name="view" value={view} />}
        <noscript>
          <button type="submit" className="btn">Show</button>
        </noscript>
      </div>
    </form>
  );
}
