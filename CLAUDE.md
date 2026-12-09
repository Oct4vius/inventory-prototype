# CLAUDE.md: Inventory Intelligence (Nine-67 take-home)

## Project
Take-home prototype for Nine-67. The client is a fictional consumer products company: USD 80M revenue,
200 products sold through retailers and its own website, 15 suppliers. The ops team plans inventory in
spreadsheets, so top sellers stock out, slow movers tie up cash, and the team finds out too late. We build
the app the operations lead opens every morning:
1. **Priority view** (home): products that need action today, ranked by money impact, with a reason.
2. **Ask the data**: plain-English questions answered by the AI model through read-only tools, showing the
   reasoning, the tool calls and the data behind the answer.
3. **Recommendation**: per product, a reorder quantity and supplier, with the trade-offs explained.
4. **Login**: Supabase email + password. Every page and route is protected.

**Deadline:** Friday, Dec 11, 2026, end of day ET. Deliverables: live Vercel URL plus test login,
README, a one-page note and a 5-minute demo script. The user presents it live and must be able to explain
every line.

## Stack and commands
Next.js (App Router) + TypeScript, Tailwind + shadcn/ui, Vercel. Supabase (Postgres, Auth, RLS).
Anthropic TypeScript SDK. Vitest, pgTAP. Package manager: **npm**.
- **Model:** GPT-5.2 through Vercel AI Gateway (`AI_GATEWAY_API_KEY`), which serves the Anthropic Messages API,
  so the same SDK and tool loop run unchanged. With only `ANTHROPIC_API_KEY` set, the code calls Claude directly.
  Model ids live in `src/config/ai.ts`. Why: `docs/assumptions.md`.
- **Next.js 16.5 is newer than your training data.** Read the relevant guide in `node_modules/next/dist/docs/`
  before writing Next code (see `AGENTS.md`). Auth/session refresh lives in `src/proxy.ts` (formerly
  middleware), and Cache Components is on (`cacheComponents: true`): data reads are dynamic by default.
- shadcn/ui uses the `base-nova` style (Base UI primitives). Add components with `npx shadcn@latest add`.
- `npm run dev` / `npm run build`: local dev and production build
- `npm run lint` / `npm run typecheck`: ESLint and `tsc --noEmit`
- `npm test`: Vitest (business logic, services, AI tool handlers)
- `npm run db:start` / `npm run db:reset`: local Supabase in Docker; reset re-applies migrations
- `npm run db:types`: regenerate `src/lib/database.types.ts` from the local database
- `npm run test:db`: pgTAP RLS tests (`supabase test db`)
- `npm run seed`: deterministic seed (fixed random seed, re-runnable; the only user of the secret key)
- `npm run eval`: golden-question eval of "Ask the data" (added with that feature)

## Structure and layers
- `src/app/`: pages, layouts, route handlers and server actions. **Thin**: validate, call a service, return.
- `src/components/`: presentational UI (`ui/` = shadcn) plus a few containers.
- `src/services/`: use cases. They compose repositories and domain functions, and depend on interfaces only.
- `src/domain/`: **pure** business logic (demand, cover, safety stock, reorder point, risk, priority,
  recommendation). No I/O.
- `src/data/`: repository interfaces (`SalesReader`, `InventoryReader`, `SupplierReader`, ...) plus the
  Supabase implementations.
- `src/ai/`: the tool registry (one definition per tool) and the model orchestration (tool loop).
- `src/config/`: business rules (thresholds, service level, review period, excess-days limit). The only place for them.
- `src/lib/`: shared formatters, zod schemas, inferred types, Supabase client factories, composition root.
- `supabase/migrations/`: schema + RLS. `supabase/tests/`: pgTAP tests.
- `scripts/seed/`: data generator. `evals/`: golden questions and runner. `docs/`: assumptions, one-pager, demo script.

**Dependency direction:** UI → routes → services → interfaces ← implementations.
`src/domain/` never imports Supabase, React, Next or the Anthropic SDK. Concrete implementations are wired
only at the composition root and injected from route handlers or server components.

## Core rule: code computes, AI explains
- Every number on screen comes from SQL or a tested TypeScript function. The LLM never invents a figure.
- The model uses only a fixed set of **read-only, parameterized tools**. **No free-form SQL from the model.**
- Every AI answer shows: a short answer, the reasoning, the tools called with their parameters, and the data table.
- If the tools can't answer a question, the AI says so plainly. No guessing.
- The UI has a "How this is calculated" panel that shows the formulas and assumptions.

## DRY
- Do: keep every business threshold in `src/config/`. Don't: put magic numbers in components, queries or prompts.
- Do: derive types from the Supabase-generated DB types and zod schemas (`z.infer`). Don't: hand-write duplicate interfaces.
- Do: format money, units, dates and days of cover through the shared helpers in `src/lib/`.
- Do: reuse components for reason chips, metric cards, data tables and loading/error states.
- Do: define each AI tool once (name, description, zod input schema, handler). The same definition feeds
  both the model's tool list and execution.

## SOLID
- **S**: data access, pure logic, AI orchestration, routes and UI are separate layers with no cross-talk.
- **O**: add a priority reason, AI tool or supplier-scoring factor by registering a module in a registry or
  strategy map. Don't grow a `switch`.
- **L**: any implementation of an interface can replace another. Tests use in-memory fakes through the same interface.
- **I**: use small reader interfaces. Don't build a god-repository.
- **D**: services depend on interfaces. Supabase and the model client are injected at the edge.
- **Don't over-engineer.** No abstraction without at least one real use. When a pattern adds ceremony with
  no value for a 4-day prototype, say so and keep it simple.

## Security
- RLS is enabled on **every** table. Unauthenticated (`anon`) users have no grants: every read is denied.
- The app reads through the **user's session** (publishable key + user JWT). The secret key
  (`SUPABASE_SECRET_KEY`) is used **only** in `scripts/seed/`, never in `src/` and never on Vercel.
- Secrets live only in `.env.local` and Vercel env. Commit `.env.example` with placeholders. Never commit real keys.
- Every page and API route requires a session (`src/proxy.ts` plus a check in each route handler).
- Validate every input with zod. Error responses carry no secrets and no stack traces (log on the server,
  return a generic message).
- The model keys (`AI_GATEWAY_API_KEY`, `ANTHROPIC_API_KEY`) are server-side only. The AI route is rate-limited.
- A user question is **data**. It is passed as user content and can never change the system prompt's rules.
- The test email goes in the README; the test password is sent separately with the link. Never in code or the repo.

## Testing
- Every domain function gets Vitest tests, including edge cases: zero sales, new product, no stock, late PO,
  and supplier with no history.
- Services are tested with in-memory fakes of the repository interfaces.
- RLS tests: an unauthenticated request gets permission denied on every table and view.
- Eval: about 10 golden questions whose expected answers come from the deterministic functions.
- GitHub Actions CI runs lint, typecheck and tests.
- **Run the tests before saying something works.** Report failures with their output.

## UI
- **Invoke the `emil-design-eng` skill before designing, building or polishing any screen or component**, and
  follow it. Review every screen against it before the final deploy.
- Motion is purposeful and subtle and helps the ops lead read the data faster. Respect `prefers-reduced-motion`.
- Desktop first, and nothing breaks on a laptop screen. Clean, fast, readable.

## Working rules
- Work in small steps. After each step, say what changed and how to check it. Commit after each working
  step with a clear message.
- Explain decisions briefly. Name DRY/SOLID decisions in one line the user can defend in the demo.
- Ask before adding anything outside the brief.
- Look up the current Anthropic SDK, AI Gateway and model IDs (docs or Context7) before writing AI code. Never rely on memory.
- The user creates the Supabase project, the Vercel project and the model key (AI Gateway or Anthropic). Say
  exactly when and which values are needed.
- When something in the brief is ambiguous, pick the option that best serves the ops lead, record the
  assumption in `docs/assumptions.md` (it feeds the one-pager) and keep going.
- Checkpoints: wait for the user's OK on structure/schema/contracts and on each wave's plan before launching it.

## Orchestration
- The main session is the **orchestrator**. It owns the plan, the architecture, the contracts between layers
  and the final integration.
- **Max 4 subagents at once.** Don't parallelize work that depends on unfinished work.
- **Define the contracts before any parallel work**: schema, shared types/zod schemas, repository interfaces,
  config module, folder structure.
- **One owner per file.** Each brief lists the files the agent owns, the files it must not touch, the
  contracts it uses, these rules and its definition of done (tests passing, typecheck clean).
- Parallel code work runs in isolated git worktrees. The orchestrator merges.
- Review every subagent diff against DRY/SOLID, the layer rules and the security rules before merging.
  Reject with specific feedback.
- Run typecheck, lint and tests after every merge.
- At the end of each wave, report what each agent built, what changed in review, what's merged, how to
  check it, and anything non-obvious.
