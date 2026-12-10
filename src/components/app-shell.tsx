import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { formatDate } from "@/lib/format";
import { BrandMark } from "./brand-mark";
import { MainNav, NavLinks } from "./main-nav";

type AppShellProps = {
  /** Signed-in user area (email + sign out). Passed in so the shell stays presentational. */
  userMenu: ReactNode;
  /** ISO date the data is current to. Shown only when provided. */
  asOf?: string;
  children: ReactNode;
};

/** Authenticated page frame: a calm sticky top bar and the content area. */
export function AppShell({ userMenu, asOf, children }: AppShellProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 h-(--app-header-height) border-b bg-background/90 backdrop-blur-sm">
        {/* On a phone: mark only, icon-only sign out, no email, so the two nav links always fit on one line. */}
        <div className="mx-auto flex h-full max-w-screen-2xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
          <Link
            href="/"
            aria-label="Inventory Intelligence"
            className="flex shrink-0 items-center gap-2 rounded-md text-sm font-semibold tracking-tight whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <BrandMark />
            <span className="hidden sm:inline">Inventory Intelligence</span>
          </Link>

          {/* Same links in the fallback, so nothing shifts when the active state appears. */}
          <Suspense fallback={<NavLinks />}>
            <MainNav />
          </Suspense>

          <div className="ml-auto flex min-w-0 items-center gap-4">
            {asOf && (
              <p className="hidden text-xs text-muted-foreground tabular-nums md:block">
                Data as of <span className="font-medium text-foreground">{formatDate(asOf, { withYear: true })}</span>
              </p>
            )}
            {userMenu}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-screen-2xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
