import type { QuestionLog } from "@/data/ports";

/** In-memory QuestionLog for tests. Same behaviour as SupabaseQuestionLog for one signed-in user. */
export class FakeQuestionLog implements QuestionLog {
  readonly questions: { question: string; askedAt: Date }[];

  constructor(
    private readonly now: () => Date,
    askedAt: Date[] = [],
  ) {
    this.questions = askedAt.map((date) => ({ question: "earlier question", askedAt: date }));
  }

  async record(question: string): Promise<void> {
    this.questions.push({ question, askedAt: this.now() });
  }

  async askedSince(since: Date): Promise<Date[]> {
    return this.questions
      .map((entry) => entry.askedAt)
      .filter((date) => date.getTime() >= since.getTime())
      .sort((a, b) => a.getTime() - b.getTime());
  }
}
