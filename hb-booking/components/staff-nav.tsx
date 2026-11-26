import Link from "next/link";

export function StaffNav({ current }: { current: "signoffs" | "members" }) {
  return (
    <nav className="pills" aria-label="Staff sections" style={{ maxWidth: 480 }}>
      <Link href="/s" className="pill" aria-current={current === "signoffs" ? "true" : undefined}>
        Sign-offs
      </Link>
      <Link href="/s/members" className="pill" aria-current={current === "members" ? "true" : undefined}>
        Members and PINs
      </Link>
    </nav>
  );
}
