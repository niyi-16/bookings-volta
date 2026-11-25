import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { displayName } from "@/lib/data";
import { currentMember } from "@/lib/auth";
import { Wrench } from "@/components/icons";
import "./globals.css";

const body = DM_Sans({ variable: "--font-body", subsets: ["latin"] });
const heading = Bricolage_Grotesque({ variable: "--font-heading", subsets: ["latin"], weight: ["600", "700"] });

export const metadata: Metadata = {
  title: { default: "Harbourside Bookings", template: "%s · Harbourside Bookings" },
  description: "See when Harbourside Makerspace machines are free and book them.",
};

export const viewport: Viewport = {
  themeColor: "#c8374f",
  width: "device-width",
  initialScale: 1,
};

async function AccountNav() {
  const member = await currentMember();
  if (!member) {
    return (
      <Link href="/m/login" className="nav-link">
        Log in
      </Link>
    );
  }
  const initials = `${member.first_name[0] ?? ""}${member.last_name[0] ?? ""}`.toUpperCase();
  return (
    <>
      {member.is_staff && (
        <Link href="/s" className="nav-link">
          Staff
        </Link>
      )}
      <Link href="/m/login" className="nav-link" aria-label={`Logged in as ${displayName(member)}. Account`}>
        <span className="hide-mobile">{displayName(member)}</span>
        <span className="avatar">{initials}</span>
      </Link>
    </>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-CA" className={`${body.variable} ${heading.variable}`}>
      <body>
        <header className="topbar">
          <div className="container topbar-inner">
            <Link href="/m" className="brand">
              <span className="brand-mark">
                <Wrench size={20} />
              </span>
              <span className="brand-name-long">Harbourside Makerspace</span>
              <span className="brand-name-short">Harbourside</span>
            </Link>
            <nav className="nav" aria-label="Main">
              <Link href="/m" className="nav-link">
                Book
              </Link>
              <Suspense fallback={<span className="avatar" aria-hidden="true" />}>
                <AccountNav />
              </Suspense>
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
