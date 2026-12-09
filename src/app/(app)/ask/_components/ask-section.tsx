import { type ReactNode, useId } from "react";

type AskSectionProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

/** A titled block of an answer; the heading labels the region for screen readers. */
export function AskSection({ title, description, children }: AskSectionProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 id={headingId} className="text-sm font-semibold tracking-tight">
          {title}
        </h2>
        {description && <p className="text-sm text-pretty text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** The question the answer below belongs to, so data is never read against the wrong question. */
export function AskedQuestion({ question }: { question: string }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-medium text-muted-foreground">You asked</p>
      <p className="text-[0.9375rem] font-medium text-pretty break-words">{question}</p>
    </div>
  );
}

/** Width for reading text (answer, reasoning); tables below use the full width. */
export const READING_WIDTH = "max-w-3xl";
