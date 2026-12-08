import type { Metadata } from "next";
import { BrandMark } from "@/components/brand-mark";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/40 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <BrandMark className="size-9" />
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Inventory Intelligence</h1>
            <p className="mt-1 text-sm text-muted-foreground">Sign in to see what needs action today.</p>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-xs">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
