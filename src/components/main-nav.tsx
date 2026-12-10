"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** `sections`: other paths that belong to the item (a product page is opened from Priorities). */
const NAV_ITEMS = [
  { href: "/", label: "Priorities", sections: ["/products"] },
  { href: "/ask", label: "Ask the data", sections: [] },
] as const;

function isActive(item: (typeof NAV_ITEMS)[number], pathname: string) {
  const own = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
  return own || item.sections.some((section) => pathname.startsWith(section));
}

/**
 * The nav links. With no pathname nothing is highlighted: that version is the
 * Suspense fallback, so the bar renders identically before the URL is known.
 */
export function NavLinks({ pathname }: { pathname?: string }) {
  return (
    <nav aria-label="Main" className="flex min-w-0 items-center gap-1">
      {NAV_ITEMS.map((item) => {
        const active = pathname !== undefined && isActive(item, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              // Color-only change, no motion: people use this nav many times a day.
              "rounded-md px-2 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground sm:px-2.5 transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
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
