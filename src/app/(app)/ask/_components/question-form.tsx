"use client";

import { ArrowUp } from "lucide-react";
import { type KeyboardEvent, type RefObject, useId } from "react";
import { Button } from "@/components/ui/button";
import { AI_RULES } from "@/config/ai";
import { formatUnits } from "@/lib/format";

const MAX_LENGTH = AI_RULES.question.maxLength;

type QuestionFormProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (question: string) => void;
  /** A question is running: the text stays readable but can't be sent again. */
  pending: boolean;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
};

/**
 * The question box. Enter asks, Shift+Enter adds a line. While a question runs the box is
 * read-only (not disabled, so focus stays where the user left it) and the button is disabled.
 */
export function QuestionForm({ value, onChange, onSubmit, pending, textareaRef }: QuestionFormProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const canSubmit = !pending && value.trim().length > 0;

  function submit() {
    if (canSubmit) onSubmit(value);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // isComposing: Enter that confirms an IME composition (e.g. Japanese input) must not send.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      aria-busy={pending}
      className="rounded-xl border bg-card shadow-xs transition-[border-color,box-shadow] duration-150 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
    >
      <label htmlFor={id} className="sr-only">
        Your question
      </label>
      <textarea
        id={id}
        ref={textareaRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        readOnly={pending}
        maxLength={MAX_LENGTH}
        rows={2}
        aria-describedby={hintId}
        placeholder="Ask about stock, sales, purchase orders or suppliers…"
        className="block max-h-48 min-h-16 w-full resize-none bg-transparent px-4 pt-3 text-[0.9375rem] leading-relaxed outline-none field-sizing-content placeholder:text-muted-foreground read-only:text-muted-foreground"
      />
      <div className="flex items-center justify-between gap-3 py-2.5 pr-2.5 pl-4">
        {/* Keyboard hint only where there is a keyboard; screen readers still get it through aria-describedby. */}
        <p id={hintId} className="hidden text-xs text-muted-foreground sm:block">
          <Kbd>Enter</Kbd> to ask, <Kbd>Shift</Kbd> + <Kbd>Enter</Kbd> for a new line
        </p>
        <div className="ml-auto flex items-center gap-3">
          <span className="text-xs text-muted-foreground tabular-nums">
            <span className="sr-only">Characters used: </span>
            {formatUnits(value.length)}/{formatUnits(MAX_LENGTH)}
          </span>
          {/* Fixed width so "Ask" -> "Asking…" doesn't move the counter. Scale on press: the click registered. */}
          <Button type="submit" disabled={!canSubmit} className="w-24 active:scale-[0.97]">
            {pending ? "Asking…" : "Ask"}
            {!pending && <ArrowUp data-icon="inline-end" aria-hidden="true" />}
          </Button>
        </div>
      </div>
    </form>
  );
}

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="rounded border bg-muted px-1 py-px font-sans text-[0.6875rem] font-medium text-foreground">
      {children}
    </kbd>
  );
}
