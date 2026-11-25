import Link from "next/link";
import { countPendingMembers } from "@/lib/data";

export async function StaffNav({ current }: { current: "signoffs" | "members" }) {
  const pending = await countPendingMembers();
  return (
    <nav className="pills" aria-label="Staff sections" style={{ maxWidth: 480 }}>
      <Link href="/s" className="pill" aria-current={current === "signoffs" ? "true" : undefined}>
        Sign-offs
      </Link>
      <Link href="/s/members" className="pill" aria-current={current === "members" ? "true" : undefined}>
        Members
        {pending > 0 && (
          <span className="badge badge-brand" aria-label={`${pending} waiting for approval`}>{pending}</span>
        )}
      </Link>
    </nav>
  );
}
