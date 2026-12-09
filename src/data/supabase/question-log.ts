import type { SupabaseClient } from "@supabase/supabase-js";
import type { QuestionLog } from "@/data/ports";
import type { Database } from "@/lib/database.types";

/**
 * ai_questions through the signed-in user's session. RLS does the scoping: user_id defaults to
 * auth.uid() on insert, and a user can read only their own rows, so no user id is passed around.
 */
export class SupabaseQuestionLog implements QuestionLog {
  constructor(private readonly db: SupabaseClient<Database>) {}

  /** One call to reserve_question(): counts and records in the same transaction, under a per-user lock. */
  async reserve(question: string, limit: { maxQuestions: number; windowMinutes: number }): Promise<Date[]> {
    const { data, error } = await this.db.rpc("reserve_question", {
      question,
      max_questions: limit.maxQuestions,
      window_minutes: limit.windowMinutes,
    });
    if (error) throw new Error("Could not record the question", { cause: error });
    return data.map((askedAt) => new Date(askedAt));
  }
}
