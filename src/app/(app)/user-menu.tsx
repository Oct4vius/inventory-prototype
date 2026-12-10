import { LogOut } from "lucide-react";
import { signOut } from "../(auth)/actions";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/supabase/server";

/**
 * Signed-in user's email and the sign-out button.
 * requireUser() is the layout's server-side session check: no valid session,
 * redirect to /login (src/proxy.ts normally redirects first).
 */
export async function UserMenu() {
  const user = await requireUser();

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="hidden truncate text-sm text-muted-foreground md:inline" title={user.email}>
        {user.email}
      </span>
      <form action={signOut}>
        {/* Icon only on a phone; the accessible name stays "Sign out". */}
        <Button type="submit" variant="ghost" size="sm" aria-label="Sign out">
          <LogOut aria-hidden="true" />
          <span className="hidden sm:inline">Sign out</span>
        </Button>
      </form>
    </div>
  );
}

/** Same footprint as UserMenu, so the top bar doesn't shift when the user streams in. */
export function UserMenuSkeleton() {
  return (
    <div className="flex items-center gap-2" aria-hidden="true">
      <Skeleton className="hidden h-4 w-44 md:block" />
      <Skeleton className="h-7 w-8 sm:w-22" />
    </div>
  );
}
