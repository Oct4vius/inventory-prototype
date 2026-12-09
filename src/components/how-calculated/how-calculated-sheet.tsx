"use client";

import { Calculator, ChevronDown } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { ReasonChip } from "@/components/reason-chip";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { Block, Section } from "./content";

/**
 * The trigger and the side sheet. It only receives plain data (built on the server),
 * so no domain function or rule object is shipped to the browser.
 */
export function HowCalculatedSheet({ sections }: { sections: Section[] }) {
  const bodyRef = useRef<HTMLDivElement>(null);
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="outline" size="sm" className="transition-[background-color,transform] duration-150 ease-out active:scale-[0.97]" />}>
        <Calculator data-icon="inline-start" />
        How this is calculated
      </SheetTrigger>
      <SheetContent
        side="right"
        // Opened with the mouse, focus goes to the scrollable body (no focus ring on the first
        // section, and arrow keys scroll). Opened with the keyboard, the default: first control.
        initialFocus={(openType) => (openType === "keyboard" ? true : bodyRef.current)}
        // Wider than the default for formulas. Drawer curve on enter (250ms), quicker exit (150ms);
        // only translate and opacity animate (GPU). With reduced motion the sheet only fades.
        className="gap-0 duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:duration-150 data-ending-style:ease-out data-[side=right]:sm:max-w-xl motion-reduce:translate-x-0! motion-reduce:transition-opacity"
      >
        <SheetHeader className="border-b px-6 pt-5 pr-14 pb-4">
          <SheetTitle className="text-lg">How this is calculated</SheetTitle>
          <SheetDescription className="text-pretty">
            Every number on screen comes from these formulas, run by tested code with the business rules shown here.
            The AI explains the numbers; it never computes them.
          </SheetDescription>
        </SheetHeader>
        <div ref={bodyRef} tabIndex={-1} className="flex-1 overflow-y-auto overscroll-contain px-6 outline-none">
          {sections.map((section, index) => (
            <SectionPanel key={section.id} section={section} defaultOpen={index === 0} />
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** One collapsible section. Native <details>: keyboard and screen-reader support for free. */
function SectionPanel({ section, defaultOpen }: { section: Section; defaultOpen: boolean }) {
  return (
    <details open={defaultOpen} className="group border-b py-1 last:border-b-0">
      <summary className="-mx-2 flex cursor-pointer list-none items-center justify-between gap-4 rounded-md px-2 py-3 font-medium outline-none select-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <span className="text-[0.9375rem]">{section.title}</span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="flex max-w-prose flex-col gap-5 pt-1 pb-6">
        <p className="leading-relaxed text-pretty text-muted-foreground">{section.summary}</p>
        {section.blocks.map((block, index) => (
          <BlockView key={index} block={block} />
        ))}
        {section.values.length > 0 && <ValuesInUse values={section.values} />}
        <p className="text-xs text-muted-foreground">
          Code: <code className="font-mono">{section.source}</code>
        </p>
      </div>
    </details>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "formulas":
      return (
        <div className="flex flex-col gap-3">
          {block.heading && <BlockHeading>{block.heading}</BlockHeading>}
          <dl className="flex flex-col gap-3">
            {block.items.map((formula) => (
              <div key={formula.name} className="flex flex-col gap-1">
                <dt className="text-xs font-medium text-muted-foreground">{formula.name}</dt>
                <dd className="rounded-md border bg-muted/40 px-3 py-2 font-mono text-[0.8125rem] leading-relaxed break-words">
                  {formula.expression}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      );
    case "entries":
      return (
        <div className="flex flex-col gap-3">
          <BlockHeading>{block.heading}</BlockHeading>
          <ul className="flex flex-col gap-4">
            {block.items.map((entry) => (
              <li key={entry.key} className="flex flex-col items-start gap-1.5">
                {entry.tone ? (
                  <ReasonChip label={entry.label} tone={entry.tone} />
                ) : (
                  <span className="font-medium">{entry.label}</span>
                )}
                <p className="leading-relaxed text-pretty">{entry.explanation}</p>
              </li>
            ))}
          </ul>
        </div>
      );
    case "notes":
      return (
        <ul className="flex list-disc flex-col gap-2 pl-5 leading-relaxed text-pretty marker:text-muted-foreground">
          {block.items.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      );
  }
}

function BlockHeading({ children }: { children: ReactNode }) {
  return <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{children}</h3>;
}

/** The current business rules behind this section, read from the config. */
function ValuesInUse({ values }: { values: Section["values"] }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-muted/40 p-3">
      <BlockHeading>Values in use</BlockHeading>
      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5">
        {values.map(({ label, value }) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
