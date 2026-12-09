import { ChevronDown, CircleExclamationPoint, Info } from "lucide-react";
import type { ToolCallRecord } from "@/ai/contracts";
import { formatUnits } from "@/lib/format";
import { paramChips, rowCountLabel, toolLabel } from "./presentation";
import { ResultTable } from "./result-table";

/**
 * "Data behind this answer": every tool call in the order the model made it, with its
 * parameters and the tables it returned. Native <details> (keyboard and screen-reader support
 * for free), first one open so the main data is visible without a click.
 */
export function ToolCallList({ calls }: { calls: ToolCallRecord[] }) {
  if (calls.length === 0) {
    return (
      <p className="rounded-xl border border-dashed px-4 py-4 text-sm text-muted-foreground">
        No data tool was called for this question, so the answer contains no figures.
      </p>
    );
  }

  return (
    <ol className="flex flex-col gap-3">
      {calls.map((call, index) => (
        <li key={index}>
          <ToolCallItem call={call} step={index + 1} defaultOpen={index === 0} />
        </li>
      ))}
    </ol>
  );
}

function ToolCallItem({ call, step, defaultOpen }: { call: ToolCallRecord; step: number; defaultOpen: boolean }) {
  const chips = paramChips(call.input);
  const tables = call.output?.tables ?? [];
  const failed = call.error !== null;

  return (
    <details open={defaultOpen} className="group rounded-xl border bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 outline-none select-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 group-open:rounded-b-none [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden="true"
          className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground tabular-nums"
        >
          {step}
        </span>
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="flex items-baseline gap-2">
            <span className="text-sm font-medium">{toolLabel(call.name)}</span>
            <code className="font-mono text-xs text-muted-foreground">{call.name}</code>
          </span>
          <span className="flex flex-wrap gap-1.5">
            <span className="sr-only">Parameters: </span>
            {chips.length === 0 ? (
              <span className="text-xs text-muted-foreground">no parameters</span>
            ) : (
              chips.map((chip) => (
                <span
                  key={chip.key}
                  className="inline-flex h-5 items-center gap-1 rounded-md border bg-muted/60 px-1.5 font-mono text-[0.6875rem]"
                >
                  <span className="text-muted-foreground">{chip.label}:</span>
                  <span className="text-foreground">{chip.value}</span>
                </span>
              ))
            )}
          </span>
        </span>
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {failed ? <span className="font-medium text-critical">Failed</span> : tableSummary(tables)}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>

      <div className="flex flex-col gap-5 border-t px-4 pt-4 pb-4">
        {failed && (
          <p className="flex items-start gap-2 text-sm text-critical">
            <CircleExclamationPoint className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              <span className="font-medium">This call returned no data.</span> {call.error}
            </span>
          </p>
        )}
        {call.output?.note && (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{call.output.note}</span>
          </p>
        )}
        {tables.map((table, index) => (
          <div key={index} className="flex flex-col gap-2">
            <h3 className="flex items-baseline gap-2 text-sm font-medium">
              {table.title}
              <span className="text-xs font-normal text-muted-foreground tabular-nums">
                {rowCountLabel(table.rows.length)}
              </span>
            </h3>
            <ResultTable table={table} />
          </div>
        ))}
        {!failed && tables.length === 0 && (
          <p className="text-sm text-muted-foreground">The tool returned no tables.</p>
        )}
      </div>
    </details>
  );
}

/** "1 table, 3 rows": what the call returned, readable while collapsed. */
function tableSummary(tables: { rows: unknown[] }[]): string {
  const rows = tables.reduce((sum, table) => sum + table.rows.length, 0);
  const tableCount = `${formatUnits(tables.length)} ${tables.length === 1 ? "table" : "tables"}`;
  return `${tableCount}, ${rowCountLabel(rows)}`;
}
