# Inventory Intelligence

The app an operations lead opens every morning to see which products need action today, why, and what
to order. Built for the Nine-67 take-home: a fictional consumer products company with $80M revenue,
200 products and 15 suppliers that plans inventory in spreadsheets today.

**Live:** https://inventory-prototype-eight.vercel.app

**Test login:** `reviewer@example.com`. The password is sent separately with the link, so it never sits in
the repository.

The data is seeded and read-only: nothing you click changes it.

## What it does

1. **Priorities** (home). The products that need action today, ranked by money impact, each with its reasons
   (stock-out risk, excess stock, late supplier) and a plain-language "why". Cards on top show the revenue at risk,
   the cash tied up in excess stock and the late purchase orders. A second table lists routine reorders due today.
2. **Recommendation** (click any product). How much to order and from which supplier, with the trade-off
   in dollars: purchase cost against the margin lost while the shelf is empty. Every option is shown.
3. **Ask the data.** Questions in plain English. The AI picks from six read-only data tools and explains what
   they return. Under every answer: the reasoning, each tool call with its parameters, and the exact rows it returned.
4. **Login.** Supabase email and password. Every page and API route requires a session.

Each screen has a **How this is calculated** panel with the formulas and the thresholds the code uses.

## The core rule: code computes, AI explains

- Every figure comes from SQL or a tested TypeScript function. The model never computes a number.
- The model can only call fixed, parameterized, read-only tools (`src/ai/tools/`). No SQL from the model.
- When the tools can't answer (a forecast, an off-topic question), it says so instead of guessing.
- The tables the model reads are the same tables shown on screen, so every figure can be checked.

## Stack

Next.js 16 (App Router, Cache Components) + TypeScript, Tailwind + shadcn/ui (Base UI), Supabase (Postgres,
Auth, RLS), Vercel. The model is **GPT-5.2 through Vercel AI Gateway**, called with the Anthropic TypeScript SDK
(the gateway serves the Anthropic Messages API). With only `ANTHROPIC_API_KEY` set, the same code calls Claude
directly. Why: see `docs/assumptions.md`.

## How the code is organised

```
src/app/        pages and route handlers: validate, call a service, return
src/services/   use cases, built on reader interfaces
src/domain/     pure business logic: demand, safety stock, reorder point, risk, priority, recommendation
src/data/       reader interfaces + Supabase implementations
src/ai/         tool registry, system prompt, tool loop
src/config/     business rules and AI settings: the only place for thresholds
supabase/       migrations (schema, views, RLS) and pgTAP tests
scripts/seed/   deterministic data generator (see scripts/seed/SCENARIOS.md)
evals/          golden questions for "Ask the data"
docs/           assumptions, one-page note, demo script
```

Dependencies point inward: UI → routes → services → interfaces ← Supabase implementations. `src/domain` imports
no framework. Priority reasons and AI tools are registries: a new one is a new module, not a new `switch` branch.

## Security

- RLS on every table. Anonymous users have no grants. The app reads with the user's session (publishable key + JWT).
- The Supabase secret key is used only by the seed script, never in `src/` or on Vercel.
- The model key is server-side only. `/api/ask` checks the session, accepts only same-origin JSON, validates
  input with zod and is rate-limited to 20 questions per user per hour. The limit is one atomic Postgres call
  (`reserve_question`), so it holds across serverless instances and concurrent requests. A question runs at
  most 6 model turns and 8 tool calls per turn.
- Every response sends `frame-ancestors 'none'`, `X-Frame-Options`, `nosniff` and a strict `Referrer-Policy`.
- The user's question is passed as data, never into the system prompt. Errors return generic messages; details
  are logged on the server.

## Run it locally

Requires Node 22, Docker and the Supabase CLI (installed with `npm ci`).

```bash
npm ci
cp .env.example .env.local     # fill in the values (see the comments in the file)
npm run db:start               # local Supabase; prints the publishable and secret keys
npm run seed                   # 18 months of data plus the seed user
npm run dev                    # http://localhost:3000
```

## Tests

| Command | What it checks |
|---|---|
| `npm test` | Vitest: domain formulas and edge cases (zero sales, new product, no stock, late PO, supplier with no history), services with in-memory fakes, AI tools, the tool loop with a scripted model, UI rendering |
| `RUN_DB_TESTS=1 npm test` | Also the Supabase readers against the local database |
| `npm run test:db` | pgTAP: RLS denies every table and view to anonymous users |
| `npm run eval` | 12 golden questions against the real model. Expected figures are read from the services, never typed by hand. Costs about $0.15 a run |
| `npm run lint`, `npm run typecheck` | ESLint, `tsc` |

GitHub Actions runs lint, typecheck, unit tests and the pgTAP tests on every push.

## Documents

- `docs/one-pager.md`: approach, AI tools used, how it was tested, what's next
- `docs/demo-script.md`: the 5-minute demo
- `docs/assumptions.md`: every decision where the brief left room, with the formulas
- `scripts/seed/SCENARIOS.md`: the planted scenarios and their expected figures
