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
      <span className="truncate text-sm text-muted-foreground" title={user.email}>
        {user.email}
      </span>
      <form action={signOut}>
        <Button type="submit" variant="ghost" size="sm">
          <LogOut aria-hidden="true" />
          Sign out
        </Button>
      </form>
    </div>
  );
}

/** Same footprint as UserMenu, so the top bar doesn't shift when the user streams in. */
export function UserMenuSkeleton() {
  return (
    <div className="flex items-center gap-2" aria-hidden="true">
      <Skeleton className="h-4 w-44" />
      <Skeleton className="h-7 w-22" />
    </div>
  );
}
