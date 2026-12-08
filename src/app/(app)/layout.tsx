import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { UserMenu, UserMenuSkeleton } from "./user-menu";

/**
 * Shell for every signed-in page.
 * Auth is checked in layers: src/proxy.ts redirects anonymous requests, UserMenu
 * re-checks the session here on the server, and RLS protects every row.
 * A layout does not re-run on client navigation, so pages and route handlers
 * that read data call requireUser() themselves.
 * The session read sits in Suspense (Cache Components): the frame prerenders,
 * the user streams in.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell
      userMenu={
        <Suspense fallback={<UserMenuSkeleton />}>
          <UserMenu />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
