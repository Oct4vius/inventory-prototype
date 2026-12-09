import { CircleCheck } from "lucide-react";
import { ReasonChip } from "@/components/reason-chip";
import type { PriorityFinding } from "@/domain/contracts";
import { formatUsd } from "@/lib/format";
import { Section } from "./section";

/** Why the product is on the priority list. Summaries are the domain's sentences, shown as is. */
export function FindingsSection({ findings }: { findings: PriorityFinding[] }) {
  return (
    <Section title="Why it is flagged">
      {findings.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl border border-dashed px-4 py-3 text-sm text-muted-foreground">
          <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
          Nothing needs action on this product today.
        </p>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border bg-card">
          {findings.map((finding) => (
            <li key={finding.ruleId} className="flex flex-col gap-2 px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <ReasonChip label={finding.label} tone={finding.tone} />
                <span className="text-xs text-muted-foreground tabular-nums">
                  {finding.impactLabel}{" "}
                  <span className="font-medium text-foreground">{formatUsd(finding.impactUsd)}</span>
                </span>
              </div>
              <p className="text-sm text-pretty">{finding.summary}</p>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
