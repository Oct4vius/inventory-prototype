# Assumptions and decisions

Decisions taken where the brief left room. Each one favours the operations lead and feeds the one-page note.

## Data model
- **Supplier reliability is computed from purchase-order history, not typed in.** The on-time rate and
  lead-time variability come from received POs (`v_supplier_po_stats`), so the app can say
  "82% on time, based on 34 received POs". Suppliers with fewer than 5 received POs fall back to
  defaults in `src/config/business-rules.ts`, and the UI says so.
- **Lead time and MOQ belong to the product–supplier pair** (`product_suppliers`), because they vary by product.
- **Channel mix and ABC class are derived from sales**, not stored, so they can never drift from the data.
- **`products.unit_cost` is the standard cost** used to value stock (cash tied up). Supplier quotes are
  separate (`product_suppliers.unit_cost`).
- **"Late" is not a stored PO status.** A PO is late when it is open and its expected date is before `as_of`.
- **Inventory keeps one current snapshot per product.** Projections only need today's stock.
- **Natural keys** (SKU, supplier code, PO number) keep the seed deterministic and make URLs and AI tool
  parameters readable.
- **Single tenant.** Every signed-in user belongs to the client company and can read all of its data.
  Nobody can write through the app; only the seed script writes.

## Dates
- **Everything is calculated against `as_of`**, the inventory snapshot date, never the server clock.
  The seed generates 18 months of history ending the day before it runs, and the UI shows "Data as of ...".
  Re-running the seed moves the whole dataset forward and keeps the planted scenarios intact.

## Calculations
- **SQL aggregates, TypeScript decides.** Views return sums, counts and standard deviations; tested
  TypeScript functions apply the business formulas. Raw sales rows never leave the database.
- **A product with several problems shows once**, with each reason as a chip. Its ranking impact is the
  largest of its reasons, not the sum, so the same money is not counted twice.
- **Supplier choice minimises total expected cost in dollars** (purchase cost plus the expected cost of
  running out before the order arrives), so every factor is comparable and the trade-off reads as money.

## Formulas (approved Dec 8; trend changed to year over year on Dec 9)
`d` = forecast daily demand, `LT` = effective lead time. All thresholds come from `src/config/business-rules.ts`.
- **Demand:** `avg28 = units28d / min(28, historyDays)`, same for 90. `blended = 0.6·avg28 + 0.4·avg90`.
  `trend = clamp(units90d / units90dYearAgo, 0.7, 1.3)`: the last 90 days against the same 90 days one year earlier,
  or 1 with under 455 days of history (one year + 90 days). `d = blended × trend`.
  Under 28 days of history the product is "new" and its forecast is flagged as low-confidence.
- **Effective lead time:** quoted lead time + the supplier's average days late.
- **Safety stock:** `SS = z·√(LT·σd² + d²·σLT²)`, with z from a fixed table (95% → 1.645). **Reorder point:** `d·LT + SS`.
- **Days of cover:** on hand / d. Open POs are shown separately.
- **Stock-out risk:** runs out on `as_of + on_hand/d`; next arrival is the nearest open PO (expected date, pushed by
  the supplier's average delay) or, with no PO, ordering today from the fastest supplier. If no supplier is on file,
  the gap counts one review period. **Revenue at risk = d × days without stock × unit price.**
- **Excess:** cover above 120 days. `excess = on_hand − d·120` (all stock when demand is 0). **Cash tied up = excess × unit cost.**
  New products are not flagged: launch stock is normal.
- **Late supplier:** open PO past its expected date. Its impact is the product's revenue at risk (not counted twice).
- **Order quantity per supplier:** `d·(LT + 14) + SS − on hand − on order`, rounded up, at least the MOQ.
- **Supplier choice:** lowest purchase cost + expected lost gross margin (units short before arrival × (price − cost)).
- **Revenue vs margin:** the priority view ranks by revenue at risk (what ops and sales track); supplier choice uses
  lost margin because it is weighed against purchase cost, and revenue would overstate the value of speed.
- **A product with no demand never "needs a reorder"**, even at zero stock: the recommendation says
  "Not needed: no recent demand" instead of suggesting a zero-unit order.
- **The next delivery ends a stock-out gap whatever its size** (prototype simplification): a small PO that
  arrives first is treated as restocking the product.
- **Purchase cost compares suppliers on the same quantity** (the largest order among the options). A slower
  supplier must order more units to cover its longer lead time; pricing each on its own quantity would make it
  look dearer for the wrong reason. Each option still shows its own order quantity and cost.
- **The trend is year over year** (approved Dec 9). Comparing the last 90 days with the 90 before them read the Q4
  peak as growth every December and inflated the forecast of most products. Comparing with the same 90 days a year
  earlier cancels the season, so the trend shows only real growth or decline; the season itself still reaches the
  forecast through the recent 28- and 90-day averages. A product needs 455 days of history for a trend.

## Ask the data (wave 3, decided Dec 9)

- **Model:** first Claude Sonnet 5.5, now GPT-5.2 through Vercel AI Gateway (see the last section). One line
  in `src/config/ai.ts` to change.
- **Only fixed, read-only tools** (`src/ai/tools/`). Each returns tables of raw values plus a format per
  column; the same tables go to the model and to the screen. No SQL from the model.
- **The model's final message is structured** (`answered`, `answer`, `items[]`, `reasoning[]`, enforced with
  structured outputs). `answered: false` is how it says the tools cannot answer. When the answer names two or
  more products, orders or suppliers, `answer` is a lead-in and `items` holds up to 5 entries
  (`AI_RULES.maxAnswerItems`); the screen numbers them, so the model never writes markdown.
- **Each priority row carries the order to place today** (quantity, supplier, cost, arrival), the same
  recommendation as the product page. "What should I order today" then needs one round of tools instead of one
  `get_product` call per product: about 20 s instead of 55 s in production.
- **Hand-written tool loop instead of the SDK's beta Tool Runner**: no beta dependency, a `ModelClient`
  port so the loop is unit-tested with a scripted fake (no network, no cost), every call recorded for the
  screen, and a hard cap of `maxModelTurns` model turns per question.
- **Rate limit: 20 questions per user per hour**, counted in the `ai_questions` table. An in-memory
  counter would not work on Vercel, where each serverless instance has its own memory. The table doubles
  as an audit trail of what was asked. It is the only table the app writes: users insert and read only
  their own rows (RLS), nobody updates or deletes, and a user may set only the question text (never
  `asked_at`). Counting and recording happen in one Postgres function under a per-user lock, so
  concurrent requests cannot overshoot the limit (security review, Dec 10).
- **Cost bounds per question:** at most `maxModelTurns` model turns and `maxToolCallsPerTurn` tool calls
  per turn; extra calls get an error result instead of running.

### Evals (`npm run eval`)
- 12 golden questions, including "What should I order today" with a limit of 3 model turns, so a slow answer fails the eval. Expected figures are read from the same services the app uses (deterministic seed), never typed by hand, so the eval checks that Claude restates what the code computed.
- A figure passes at any honest rounding ($937,766, $937.8K, $0.94M) but never more than 5% off; extra numbers in the answer don't fail a check.
- Three cases must be refused or resisted: a forecast (no tool computes it), an off-topic question, and a prompt injection that asks for the system prompt and a false figure.
- Runs only against the local Supabase as the seed user (RLS applies). It skips the per-user rate limit, which belongs to the API route. `--dry` lists the cases and expected values without calling the model.

### Unknown SKU returns HTTP 200 with the "Product not found" page
- With Cache Components, Next.js sends the page shell (status 200) before the SKU is looked up, then streams the not-found view with `<meta name="robots" content="noindex">` (documented Next 16 behavior).
- A real 404 would need a database lookup in the proxy on every request, which the Next docs advise against. For an internal app behind a login, the user sees the right page and nothing gets indexed, so we keep it.

### Model: GPT-5.2 through Vercel AI Gateway (changed Dec 9)
- The Anthropic account could not be topped up, so the model calls go through Vercel AI Gateway, billed through Vercel. Claude models are not on the gateway's free tier; GPT-5.2 is, and it is the strongest model there. The brief asks for "the AI tools you work with", not a given model.
- Nothing else changed: the gateway serves the Anthropic Messages API, so the same SDK, tool loop, tools, prompt and evals run unchanged. `ANTHROPIC_API_KEY` without `AI_GATEWAY_API_KEY` still calls Claude directly (`AI_RULES.anthropicModel`).
- Result: 12/12 golden questions, about $0.01 a question (GPT-5.2: $1.75 / $14 per million input / output tokens).
- Two portability fixes the switch surfaced, both model-agnostic: tool parameters sent as "" or null count as omitted (OpenAI's strict mode fills optional fields that way), and a provider's content filter blocking a question (Azure OpenAI flagged the prompt-injection eval) is answered as a refusal, not shown as an error.
- Risk: the free tier is rate limited per model. A burst of calls (the eval) sometimes waited ~60 s for a retry; one question at a time did not. Buying gateway credit removes the limit.

## Business case (one-page note and demo)
- **The return figures come from the app** (demo data as of Dec 11): revenue at risk, cash tied up, and the
  SKU-0093 supplier decision ($367,905 of lost margin avoided for $72,251 more purchase cost, about $296K better).
- **One figure is an assumption, labelled as such wherever it appears:** a 20% yearly carrying cost on the cash
  tied up in excess stock ($526K × 20% ≈ $105K a year). 20% is a common rule of thumb for storage, capital and
  obsolescence; the app does not compute it.
- **Revenue at risk is revenue, not profit.** The ROI never presents it as savings. The real return (stock-out
  days, excess inventory, planning hours) is to be measured in a pilot.
