import type { Metadata } from "next";
import { HowCalculated } from "@/components/how-calculated";
import { PageHeader } from "@/components/page-header";
import { AskPanel } from "./_components/ask-panel";

export const metadata: Metadata = { title: "Ask the data" };

/**
 * Ask the data: plain-English questions answered by Claude through fixed, read-only tools.
 * Static frame (prerendered with Cache Components); the question and its answer live in the
 * client panel, which calls POST /api/ask. That route checks the session itself, and the proxy
 * keeps anonymous visitors off this page.
 */
export default function AskPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Ask the data"
        description="Answers come only from the app's data tools. The AI picks the tools and explains what they return; it never computes a number."
        // The tools return the same figures as the Priorities and product pages, so the
        // panel opens on how those are ranked.
        actions={<HowCalculated topic="priorities" />}
      />
      <AskPanel />
    </div>
  );
}
