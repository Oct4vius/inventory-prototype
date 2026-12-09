import type { SupabaseClient } from "@supabase/supabase-js";
import type { QuestionLog } from "@/data/ports";
import type { Database } from "@/lib/database.types";
import { mapRows } from "./map-result";

/**
 * ai_questions through the signed-in user's session. RLS does the scoping: user_id defaults to
 * auth.uid() on insert, and a user can read only their own rows, so no user id is passed around.
 */
export class SupabaseQuestionLog implements QuestionLog {
  constructor(private readonly db: SupabaseClient<Database>) {}

  async record(question: string): Promise<void> {
    const { error } = await this.db.from("ai_questions").insert({ question });
    if (error) throw new Error("Could not record the question", { cause: error });
  }

  /** Oldest first. A user asks at most a few dozen questions per window: well under the row cap. */
  async askedSince(since: Date): Promise<Date[]> {
    const result = await this.db
      .from("ai_questions")
      .select("asked_at")
      .gte("asked_at", since.toISOString())
      .order("asked_at");
    return mapRows("questions", result, (row) => new Date(row.asked_at));
  }
}
