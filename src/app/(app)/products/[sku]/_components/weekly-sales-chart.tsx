"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import type { WeeklySales } from "@/domain/model";
import { formatDate, formatUnits } from "@/lib/format";
import { useReducedMotion } from "./use-reduced-motion";

// Categorical slots 1 and 2 (blue, orange): told apart under color-vision deficiency too.
const CHART_CONFIG = {
  retailUnits: { label: "Retail", theme: { light: "#257de0", dark: "#338ced" } },
  webUnits: { label: "Web", theme: { light: "#f47230", dark: "#e76624" } },
} satisfies ChartConfig;

type SeriesKey = keyof typeof CHART_CONFIG;

/** Weekly units, retail and web stacked. A client component: recharts measures the DOM. */
export function WeeklySalesChart({ weeks, summary }: { weeks: WeeklySales[]; summary: string }) {
  const reduceMotion = useReducedMotion();

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sr-only">{summary}</figcaption>
      <ChartContainer config={CHART_CONFIG} className="aspect-auto h-64 w-full">
        <BarChart data={weeks} barCategoryGap={1} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="weekStart"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={40}
            tickFormatter={(value: string) => formatDate(value)}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={48}
            tickFormatter={(value: number) => formatUnits(value)}
          />
          <ChartTooltip
            cursor={{ fillOpacity: 0.6 }}
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => {
                  const week = payload?.[0]?.payload as WeeklySales | undefined;
                  return week ? `Week of ${formatDate(week.weekStart, { withYear: true })}` : null;
                }}
                formatter={(value, name) => (
                  <div className="flex w-full items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: `var(--color-${String(name)})` }}
                      aria-hidden="true"
                    />
                    <span className="text-muted-foreground">{CHART_CONFIG[name as SeriesKey]?.label ?? name}</span>
                    <span className="ml-auto font-medium text-foreground tabular-nums">
                      {formatUnits(Number(value))}
                    </span>
                  </div>
                )}
              />
            }
          />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar
            dataKey="retailUnits"
            stackId="units"
            fill="var(--color-retailUnits)"
            isAnimationActive={!reduceMotion}
            animationDuration={300}
          />
          <Bar
            dataKey="webUnits"
            stackId="units"
            fill="var(--color-webUnits)"
            radius={[2, 2, 0, 0]}
            isAnimationActive={!reduceMotion}
            animationDuration={300}
          />
        </BarChart>
      </ChartContainer>
    </figure>
  );
}
