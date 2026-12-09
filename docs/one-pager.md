# Inventory Intelligence: one-page note

**Live:** https://inventory-prototype-eight.vercel.app · test login: `reviewer@example.com` (password sent separately)

## Approach

I built the screen the operations lead opens every morning, around one question: *what needs action today,
and how much money is at stake?* Three decisions shape it.

- **Rank by money, not by alerts.** Every flagged product carries a dollar impact: revenue at risk for a
  stock-out, cash tied up for excess stock. A product with several problems shows once, ranked by its largest
  impact, so the same money is never counted twice.
- **Recommend in dollars.** The supplier choice weighs purchase cost against the margin lost while the shelf is
  empty, so the trade-off reads as money. The planted case: the cheapest supplier for SKU-0093 saves $72K but
  arrives 59 days later and loses $367K of margin.
- **Code computes, AI explains.** Every figure comes from SQL or a tested TypeScript function. "Ask the data"
  gives the model six fixed, read-only tools (no SQL) and shows the reasoning, each tool call and the exact
  rows behind the answer. When the tools can't answer, it says so.

Supplier reliability is computed from purchase-order history, not typed in, and every threshold lives in one
config file that the "How this is calculated" panels display. The data is a deterministic seed: 18 months of
sales for 200 products, with planted scenarios (a best seller about to run out, slow movers, a late supplier,
a cheap-but-slow supplier) so the demo tells a true story. Assumptions are written down in `docs/assumptions.md`.

## AI tools used

- **Claude Code** (Opus) as the main tool. The main session acted as orchestrator: schema, contracts and
  formulas were agreed first (I approved each checkpoint), then up to four subagents built in parallel git
  worktrees, each owning its own files. Every diff was reviewed against the layer, DRY/SOLID and security
  rules before merging, and the `emil-design-eng` skill guided the UI polish.
- **Context7 docs** for Next.js 16, Supabase and the Anthropic SDK, which are newer than the model's training
  data. The Supabase and Vercel connectors for setup, logs and deploys, and Claude in Chrome to check each screen.
- **In the app:** GPT-5.2 through Vercel AI Gateway, called with the Anthropic SDK. I started on Claude Sonnet;
  when the Anthropic account couldn't be topped up, the gateway let me switch the model without changing the
  code path, and the evals caught the two portability issues the switch caused.

## How it was tested

- **420 Vitest tests:** every domain formula with its edge cases (zero sales, new product, no stock, late PO,
  supplier with no history), services against in-memory fakes, each AI tool, and the tool loop against a
  scripted fake model, with no network and no cost.
- **pgTAP:** RLS denies every table and view to anonymous users; users only see their own question log.
- **Evals:** 12 golden questions run against the real model. Expected figures are read from the same services
  the app uses, never typed by hand. Three cases must be refused: a forecast, an off-topic question and a
  prompt injection. 12/12 at about $0.01 a question.
- **CI** (GitHub Actions) runs lint, typecheck, unit tests and pgTAP on every push. Each screen was checked
  in the browser.

## What's next

1. **Real data.** Load from the ERP or WMS (a nightly sync into the same tables). The readers sit behind
   interfaces, so only the import is new.
2. **Close the loop.** Turn a recommendation into a draft PO for approval, and record which suggestions
   were followed.
3. **Better forecasting.** Promotions, retailer orders and seasonality by product, checked against actual sales.
4. **Roles and alerts.** Per-team views, a morning email of new priorities, an audit trail of decisions.
5. **Speed of "Ask the data".** Paid gateway credit removes the free-tier rate limits; stream the answer as
   the tools return.
