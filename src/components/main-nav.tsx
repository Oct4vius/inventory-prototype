"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Priorities" },
  { href: "/ask", label: "Ask the data" },
] as const;

function isActive(href: string, pathname: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/**
 * The nav links. With no pathname nothing is highlighted: that version is the
 * Suspense fallback, so the bar renders identically before the URL is known.
 */
export function NavLinks({ pathname }: { pathname?: string }) {
  return (
    <nav aria-label="Main" className="flex items-center gap-1">
      {NAV_ITEMS.map((item) => {
        const active = pathname !== undefined && isActive(item.href, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              // Color-only change, no motion: people use this nav many times a day.
              "rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
              active && "bg-muted text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Highlights the current page. Reads the URL, so it sits in a Suspense boundary in AppShell. */
export function MainNav() {
  return <NavLinks pathname={usePathname()} />;
}
