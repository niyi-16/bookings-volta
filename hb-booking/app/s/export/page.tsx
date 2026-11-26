import { Suspense } from "react";
import { StaffNav } from "@/components/staff-nav";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Export" };

const FILES = [
  {
    file: "members",
    title: "Members and sign-offs",
    about: "One row per member: member number, name, youth, PIN set, staff role, and the date of each sign-off.",
  },
  {
    file: "signoffs",
    title: "Every sign-off",
    about: "One row per sign-off: who, which machine, when, who signed them off, and whether it came from the binder or the app.",
  },
  {
    file: "bookings",
    title: "Bookings, last 12 months",
    about: "One row per booking, with whether the member is signed off on that machine. Useful for the insurance renewal.",
  },
];

export default function ExportPage() {
  return (
    <main className="container page">
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span className="badge badge-ok" style={{ alignSelf: "flex-start" }}>Staff · Admin</span>
        <h1 className="page-title">Export</h1>
        <p className="lede">Download lists as CSV files. They open in Excel, Numbers or Google Sheets.</p>
      </div>
      <Suspense fallback={<div className="skeleton" style={{ height: 320 }} />}>
        <ExportContent />
      </Suspense>
    </main>
  );
}

async function ExportContent() {
  const me = await requireStaff("/s/export", "export");
  return (
    <>
      <StaffNav current="export" role={me.role} />
      <div className="machine-grid">
        {FILES.map((f) => (
          <section key={f.file} className="card section" aria-labelledby={`${f.file}-title`}>
            <h2 id={`${f.file}-title`} className="section-title">{f.title}</h2>
            <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 15 }}>{f.about}</p>
            <a href={`/s/export/${f.file}.csv`} className="btn btn-primary" download>
              Download CSV
            </a>
          </section>
        ))}
      </div>
      <p className="notice notice-brand" style={{ margin: 0, display: "block" }}>
        <strong>These files hold member names.</strong> Keep them on your own computer like the member list, don&apos;t
        post or forward them, and delete old copies you no longer need.
      </p>
    </>
  );
}
