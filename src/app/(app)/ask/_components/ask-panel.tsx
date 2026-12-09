"use client";

import { Clock, LogIn, MessagesSquare } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import type { AskResult } from "@/ai/contracts";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { buttonVariants } from "@/components/ui/button";
import { type AskFailure, askQuestion, failureCopy } from "./ask-client";
import { AskPending } from "./ask-pending";
import { AskResultView } from "./ask-result-view";
import { AskedQuestion } from "./ask-section";
import { QuestionForm } from "./question-form";
import { SuggestedQuestions } from "./suggested-questions";

type AskState =
  | { phase: "idle" }
  | { phase: "pending"; question: string }
  | { phase: "answered"; question: string; result: AskResult }
  | { phase: "failed"; question: string; failure: AskFailure };

/** What the screen-reader live region says. Failures are announced by their own role="alert". */
function announcement(state: AskState): string {
  if (state.phase === "pending") return "Checking the data…";
  if (state.phase !== "answered") return "";
  const { status, answer } = state.result;
  return status === "answered" ? `Answer: ${answer}` : `The data tools can't answer this. ${answer}`;
}

/**
 * The interactive part of "Ask the data": the question box, the suggestions and one answer at a time.
 * A new question replaces the previous answer (instead of dimming it under the new question),
 * so a table on screen is never read as the answer to a question it doesn't belong to.
 */
export function AskPanel() {
  const [draft, setDraft] = useState("");
  const [state, setState] = useState<AskState>({ phase: "idle" });
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pending = state.phase === "pending";

  async function ask(raw: string) {
    const question = raw.trim();
    if (question.length === 0 || pending) return;
    setDraft(question);
    setState({ phase: "pending", question });
    const outcome = await askQuestion(question);
    setState(
      outcome.ok
        ? { phase: "answered", question, result: outcome.result }
        : { phase: "failed", question, failure: outcome },
    );
  }

  function pick(question: string) {
    // Focus the box first: the clicked suggestion is disabled while the question runs,
    // and focus should stay somewhere useful rather than drop to the page.
    textareaRef.current?.focus();
    void ask(question);
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="max-w-3xl">
        <QuestionForm
          value={draft}
          onChange={setDraft}
          onSubmit={(question) => void ask(question)}
          pending={pending}
          textareaRef={textareaRef}
        />
      </div>

      {/* Always mounted, so screen readers announce what changes inside it. */}
      <p aria-live="polite" className="sr-only">
        {announcement(state)}
      </p>

      {state.phase === "idle" && (
        <EmptyState
          icon={MessagesSquare}
          title="Ask about stock, sales, purchase orders or suppliers"
          description="Pick a question to start, or write your own. Each answer lists the data it used."
          action={
            <div className="mt-2 w-full max-w-3xl">
              <SuggestedQuestions onPick={pick} disabled={pending} layout="grid" />
            </div>
          }
        />
      )}

      {state.phase === "pending" && <AskPending key={state.question} question={state.question} />}

      {state.phase === "answered" && (
        // Replaces the skeleton with a short fade (a 4px rise unless reduced motion), so the swap isn't a jump.
        <div className="animate-in duration-200 ease-out fade-in motion-safe:slide-in-from-bottom-1">
          <AskResultView question={state.question} result={state.result} />
        </div>
      )}

      {state.phase === "failed" && (
        // The question stays on screen, as it does while pending and once answered.
        <div className="flex flex-col gap-4">
          <AskedQuestion question={state.question} />
          <Failure failure={state.failure} onRetry={() => void ask(state.question)} />
        </div>
      )}

      {(state.phase === "answered" || state.phase === "failed") && (
        <div className="flex flex-col gap-2 border-t pt-6">
          <p className="text-xs font-medium text-muted-foreground">Other questions to try</p>
          <SuggestedQuestions onPick={pick} disabled={pending} layout="inline" exclude={state.question} />
        </div>
      )}
    </div>
  );
}

/** A failed question. Errors use the shared ErrorState; a limit or an ended session is a calm notice. */
function Failure({ failure, onRetry }: { failure: AskFailure; onRetry: () => void }) {
  const copy = failureCopy(failure);

  if (copy.tone === "error") {
    return <ErrorState title={copy.title} description={copy.description} onRetry={copy.canRetry ? onRetry : undefined} />;
  }

  return (
    <div role="alert">
      <EmptyState
        icon={copy.signIn ? LogIn : Clock}
        title={copy.title}
        description={copy.description}
        action={
          copy.signIn && (
            <Link href="/login" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Sign in
            </Link>
          )
        }
      />
    </div>
  );
}
