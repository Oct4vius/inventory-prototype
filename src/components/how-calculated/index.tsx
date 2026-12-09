// CONTRACT STUB (wave 2): agent C replaces the body. Pages import it as is; the props are fixed.
import { Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Which explanation to open first: the home page's ranking, or a product's reorder recommendation. */
export type HowCalculatedTopic = "priorities" | "recommendation";

export type HowCalculatedProps = {
  topic: HowCalculatedTopic;
};

/** A button that opens the formulas and the current business rules behind the numbers on the page. */
export function HowCalculated({ topic }: HowCalculatedProps) {
  return (
    <Button variant="outline" size="sm" data-topic={topic} disabled>
      <Calculator data-icon="inline-start" />
      How this is calculated
    </Button>
  );
}
