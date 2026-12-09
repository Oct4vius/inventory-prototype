import { AI_TOOLS } from "@/ai/tools";
import { AI_RULES } from "@/config/ai";
import { BUSINESS_RULES } from "@/config/business-rules";
import { PRIORITY_RULES } from "@/domain/priority";
import { SUPPLIER_FACTORS } from "@/domain/recommendation/factors";
import { buildAskSection, buildSections, orderForTopic, type HowCalculatedTopic } from "./content";
import { HowCalculatedSheet } from "./how-calculated-sheet";

export type { HowCalculatedTopic };

export type HowCalculatedProps = {
  topic: HowCalculatedTopic;
};

/**
 * A button that opens the formulas and the current business rules behind the numbers on the page.
 * Server Component: it reads the config and the registries here and sends only plain text to the client.
 */
export function HowCalculated({ topic }: HowCalculatedProps) {
  const sections = orderForTopic(
    [...buildSections(BUSINESS_RULES, PRIORITY_RULES, SUPPLIER_FACTORS), buildAskSection(AI_RULES, AI_TOOLS)],
    topic,
  );
  return <HowCalculatedSheet sections={sections} />;
}
