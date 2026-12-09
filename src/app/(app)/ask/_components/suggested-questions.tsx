"use client";

import { CornerDownLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** Questions the tools answer well: one per kind of daily decision (stock, cash, orders, suppliers, sales). */
export const SUGGESTED_QUESTIONS = [
  "Which products will run out before their next delivery?",
  "How much cash is tied up in excess stock, and in which products?",
  "What should I order today, and from which supplier?",
  "Which suppliers deliver late most often?",
  "Why does SKU-0093 need a reorder now?",
  "What are our top 5 products by revenue?",
] as const;

type SuggestedQuestionsProps = {
  onPick: (question: string) => void;
  disabled: boolean;
  /** "grid": the empty state before the first question. "inline": compact pills under an answer. */
  layout: "grid" | "inline";
  /** A question not to offer again (the one just asked). */
  exclude?: string;
};

/** One click fills the box and asks. Color-only hover; a small press scale confirms the click. */
export function SuggestedQuestions({ onPick, disabled, layout, exclude }: SuggestedQuestionsProps) {
  return (
    <ul className={cn(layout === "grid" ? "grid w-full gap-2 sm:grid-cols-2" : "flex flex-wrap gap-2")}>
      {SUGGESTED_QUESTIONS.filter((question) => question !== exclude).map((question) => (
        <li key={question} className="flex">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onPick(question)}
            className={cn(
              "group flex items-center gap-2 border bg-card text-left transition-[background-color,color,transform] duration-150 ease-out outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
              layout === "grid"
                ? "w-full justify-between rounded-lg px-3.5 py-3 text-sm"
                : "rounded-full px-3 py-1 text-xs text-muted-foreground hover:text-foreground",
            )}
          >
            <span className="text-pretty">{question}</span>
            {layout === "grid" && (
              <CornerDownLeft
                aria-hidden="true"
                className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
              />
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
