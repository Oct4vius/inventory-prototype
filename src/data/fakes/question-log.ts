import type { QuestionLog } from "@/data/ports";

const MS_PER_MINUTE = 60_000;

/** In-memory QuestionLog for tests. Same behaviour as SupabaseQuestionLog for one signed-in user. */
export class FakeQuestionLog implements QuestionLog {
  readonly questions: { question: string; askedAt: Date }[];

  constructor(
    private readonly now: () => Date,
    askedAt: Date[] = [],
  ) {
    this.questions = askedAt.map((date) => ({ question: "earlier question", askedAt: date }));
  }

  /** No await between the read and the write, so it is atomic like the database function. */
  async reserve(question: string, limit: { maxQuestions: number; windowMinutes: number }): Promise<Date[]> {
    const current = this.now();
    const since = current.getTime() - limit.windowMinutes * MS_PER_MINUTE;
    const asked = this.questions
      .map((entry) => entry.askedAt)
      .filter((date) => date.getTime() >= since)
      .sort((a, b) => a.getTime() - b.getTime());
    if (asked.length < limit.maxQuestions) this.questions.push({ question, askedAt: current });
    return asked;
  }
}
