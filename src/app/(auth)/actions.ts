"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const SignInSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
});

export type SignInState = { error: string | null; email: string };

/** One message for every failure, so the form never reveals which part was wrong. */
const GENERIC_ERROR = "Invalid email or password.";

export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const parsed = SignInSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: GENERIC_ERROR, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Log the code on the server only; the user sees the generic message.
    console.error("Sign-in failed:", error.code ?? error.status);
    return { error: GENERIC_ERROR, email };
  }

  // Outside any try/catch: redirect() works by throwing.
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
