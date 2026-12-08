import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";

type MetricCardProps = {
  label: string;
  /** Already formatted (src/lib/format.ts), e.g. "$1.2M". */
  value: string;
  /** Optional line under the value: a sub-value or where the number comes from. */
  hint?: ReactNode;
};

/** One headline figure. Tabular numbers so values line up across cards. */
export function MetricCard({ label, value, hint }: MetricCardProps) {
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-1">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
        {hint && <p className="text-xs text-muted-foreground tabular-nums">{hint}</p>}
      </CardContent>
    </Card>
  );
}
