# Inventory Intelligence: one-page note

**Live:** https://inventory-prototype-eight.vercel.app · test login: `reviewer@example.com` (password sent separately)

## The problem, the outcome, the return

The ops team plans 200 products in spreadsheets. Top sellers run out, slow movers tie up cash, and the team
finds out too late. The app turns that into one ranked list each morning: what needs action, why, and how much
money is at stake. **The outcome is acting before the stock-out, not after.**

On the demo data (seeded, as of Dec 11), the morning screen shows:
- **$1.5M of revenue at risk** across 8 products. The best seller runs out in 8 days; its fastest supplier
  needs 46.
- **$526K of cash tied up** in 9 slow movers. At a 20% yearly carrying cost (an assumption, not a figure the
  app computes), holding it costs about $105K a year.
- **One decision, worth $296K.** For SKU-0093, the cheapest supplier saves $72K but arrives 59 days later and
  loses $368K of margin. The app recommends the faster supplier and shows why in dollars.

**Running cost:** about $0.01 per AI question, and hosting on free tiers. The real return should be measured in a
pilot: stock-out days, excess inventory and planning hours, before and after.

## Approach

- **Rank by money, not by alerts.** A product with several problems shows once, ranked by its largest
  impact, so the same money is never counted twice.
- **Code computes, AI explains.** Every figure comes from SQL or a tested TypeScript function. "Ask the data"
  gives the model six fixed, read-only tools (no SQL) and shows the reasoning, each tool call and the exact rows.
- **No black box.** Supplier reliability comes from PO history; every threshold lives in one config file, shown
  in the "How this is calculated" panels.

## How I built it: AI-native, human in the loop

I built with **Claude Code**. I wrote the rules first (layers, DRY/SOLID, security, "code computes, AI
explains") and approved the schema, contracts and every formula before any code was written. Then up to four
subagents built in parallel git worktrees, each owning its own files. Every diff was reviewed before merging.
About 100 small commits, each marked as co-authored by the AI.

What review, tests and evals caught:
- **A formula that read the season as growth.** The first trend compared the last 90 days with the 90 before,
  so the December peak inflated every forecast. Review caught it; I approved year over year instead.
- **Model bugs the evals caught.** 12 golden questions run against the real model, with expected figures read
  from the code, never typed. They caught raw figures like $939,169.7153, empty parameters from GPT, and a tool
  note the model misread. 12/12 now.
- **Production checks.** "What should I order today" took 55 s live. We redesigned the tool so it takes one
  round (about 20 s), and added an eval that fails if it gets slow again.
- **Over 430 Vitest tests** (zero sales, new product, no stock, late PO, supplier with no history), **pgTAP** RLS
  tests, and **CI** on every push.

In the app, the model is GPT-5.2 through Vercel AI Gateway; the same code calls Claude directly.

## UI and UX

- **The answer first.** The home page opens on the money and the ranked list; each row says why in one sentence,
  and one click gives the order to place.
- **Trust built in.** Every AI answer shows its data; lists come back numbered; figures read the same everywhere.
- **Fast every day.** Instant, shareable filters. Short motion only where it helps; the calculation panel was
  rebuilt when it felt slow (10 to 60+ fps).

## What's next

1. **Real data:** a nightly ERP/WMS sync; the readers sit behind interfaces, so only the import is new.
2. **Close the loop:** recommendation to draft PO, tracking which suggestions were followed.
3. **Measure the return** in a pilot, and **better forecasts** with promotions and retailer orders.
