import { CircleExclamationPoint, Info, TriangleExclamationPoint, type LucideIcon } from "lucide-react";
import type { FindingTone } from "@/domain/contracts";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Each tone has its own icon shape and a spoken name, so meaning never depends on color alone. */
const TONES: Record<FindingTone, { name: string; icon: LucideIcon; className: string }> = {
  critical: { name: "Critical", icon: CircleExclamationPoint, className: "bg-critical/10 text-critical border-critical/20" },
  warning: { name: "Warning", icon: TriangleExclamationPoint, className: "bg-warning/10 text-warning border-warning/25" },
  info: { name: "Info", icon: Info, className: "bg-info/10 text-info border-info/20" },
};

/** Why a product needs action, e.g. "Stock-out risk", colored by severity. */
export function ReasonChip({ label, tone }: { label: string; tone: FindingTone }) {
  const { name, icon: Icon, className } = TONES[tone];
  return (
    <Badge variant="outline" className={cn("gap-1", className)}>
      <Icon aria-hidden="true" />
      <span className="sr-only">{name}: </span>
      {label}
    </Badge>
  );
}
