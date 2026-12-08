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
