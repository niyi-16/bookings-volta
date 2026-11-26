import Link from "next/link";
import { can, type Role } from "@/lib/roles";

/** Staff sections, showing only the ones this staff member's role allows. */
export function StaffNav({ current, role }: { current: "signoffs" | "book" | "training" | "members" | "export"; role: Role | null }) {
  const tabs = [
    { id: "signoffs", href: "/s", label: "Sign-offs", show: can(role, "signoffs") },
    { id: "book", href: "/s/book", label: "Book for a member", show: can(role, "book") },
    { id: "training", href: "/s/training", label: "Training lists", show: can(role, "members") },
    { id: "members", href: "/s/members", label: "Members and PINs", show: can(role, "members") },
    { id: "export", href: "/s/export", label: "Export", show: can(role, "export") },
  ] as const;
  return (
    <nav className="pills" aria-label="Staff sections" style={{ maxWidth: 720 }}>
      {tabs
        .filter((t) => t.show)
        .map((t) => (
          <Link key={t.id} href={t.href} className="pill" aria-current={current === t.id ? "true" : undefined}>
            {t.label}
          </Link>
        ))}
    </nav>
  );
}
