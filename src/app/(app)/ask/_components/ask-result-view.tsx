import { CircleQuestionMark, MessageSquareText } from "lucide-react";
import type { AskResult } from "@/ai/contracts";
import { cn } from "@/lib/utils";
import { AskSection, AskedQuestion, READING_WIDTH } from "./ask-section";
import { ToolCallList } from "./tool-call-list";

/**
 * One answer: the question, the answer, how it was reached, and the data behind it.
 * Display only: the text comes from the model, every figure in the tables from the tools.
 */
export function AskResultView({
  question,
  result,
}: {
  question: string;
  result: AskResult;
}) {
  return (
    <article className="flex flex-col gap-8">
      <div className={cn("flex flex-col gap-4", READING_WIDTH)}>
        <AskedQuestion question={question} />
        {result.status === "answered" ? (
          <Answer text={result.answer} items={result.items} />
        ) : (
          <CannotAnswer text={result.answer} />
        )}
      </div>

      {result.reasoning.length > 0 && (
        <div className={READING_WIDTH}>
          <AskSection title="How the answer was reached">
            <ol className="flex flex-col gap-2">
              {result.reasoning.map((step, index) => (
                <li key={index} className="flex gap-3 text-sm leading-relaxed">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border text-[0.6875rem] font-medium text-muted-foreground tabular-nums"
                  >
                    {index + 1}
                  </span>
                  <span className="text-pretty">{step}</span>
                </li>
              ))}
            </ol>
          </AskSection>
        </div>
      )}

      <AskSection
        title="Data behind this answer"
        description="The tools the AI called, with their parameters and the exact rows they returned. Every figure comes from here."
      >
        <ToolCallList calls={result.toolCalls} />
      </AskSection>
    </article>
  );
}

/** The lead-in sentence, then the list (when the answer is one), numbered by the screen. */
function Answer({ text, items }: { text: string; items: string[] }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-card px-5 py-4 shadow-xs">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <MessageSquareText className="size-3.5" aria-hidden="true" />
        Answer
      </p>
      <p className="text-base leading-relaxed font-medium text-pretty">
        {text}
      </p>
      {items.length > 0 && (
        <ol className="flex flex-col gap-1.5 pt-1">
          {items.map((item, index) => (
            <li
              key={index}
              className="flex gap-2.5 text-[0.9375rem] leading-relaxed"
            >
              <span className="w-4 shrink-0 text-right font-medium text-muted-foreground tabular-nums">
                {index + 1}.
              </span>
              <span className="text-pretty">{item}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Not an error: the question is outside what the tools cover. Neutral, dashed, no alarm color. */
function CannotAnswer({ text }: { text: string }) {
  return (
    <div className="flex gap-3 rounded-xl border border-dashed bg-muted/40 px-5 py-4">
      <CircleQuestionMark
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">
          The data tools can&apos;t answer this
        </p>
        <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
          {text}
        </p>
      </div>
    </div>
  );
}
