# Seed data and planted scenarios

`npm run seed` builds a fictional consumer products company and writes it to the database in `.env.local`.
The output is deterministic: seed 67 plus the `as_of` date always give the same rows.

- **15 suppliers.** 6 are domestic (US and Mexico, quoted lead times 7–21 days). 9 are overseas
  (China, Vietnam, India, Germany, Taiwan, 35–75 days).
- **200 products** (`SKU-0001`..`SKU-0200`) in 8 categories, priced $8–$120. Standard cost is 35–55% of price.
- **379 supplier options.** Each product has 1–3. Overseas options are 3–12% cheaper and slower, with bigger MOQs.
- **About 193k daily sales rows.** Retail and web sales over 548 days, ending the day before `as_of`. Each day's
  sales follow the product's season, its trend and some random noise. Most products peak in Q4; outdoor and travel
  peak in summer, fitness in January. ~15% of products grow about 30–50% a year and ~12% decline about 30–45% a year.
- **Revenue over the last 365 days: $79.98M.** The top 20% of products make 79% of it.
- **2,571 purchase orders.** 2,395 received, 39 cancelled and 137 open.
- **Inventory: one snapshot per product, dated `as_of`.**

The supplier's reliability is never stored. It comes out of the PO history: `received_at` vs `expected_at`.

## How stock is set

1. Generate the sales.
2. Compute the forecast demand `d` exactly as the app will (`app-formulas.ts` mirrors `docs/assumptions.md`).
3. Set `on_hand = days of cover × d`.

A planted scenario therefore keeps its margin on any `as_of` date and in any season. A test checks this for
December and June.

**Healthy products (180 of 200)** hold 35–90 days of cover, so they never count as excess (over 120 days).
Their next arrival is at least 7 days before they run out. That arrival is either an open PO (its expected date
plus the supplier's average delay) or, with no open PO, an order placed today with the fastest supplier.

The test suite applies the approved rules to every product and checks two things: exactly the planted products
below are flagged, and there are **20 flagged products in total**.

Numbers below are for `as_of = 2026-12-08`. With a different date, `d` moves with the season, so every
dollar figure moves too. Cover days and which products are flagged stay the same.

## 1. Top sellers about to stock out

All five are A class. Each one runs out well before its next stock arrives.

| SKU | Product | d/day | Cover | Next arrival | Gap | Revenue at risk |
|---|---|---|---|---|---|---|
| SKU-0012 | Insulated Steel Tumbler 20oz (#1 seller) | 1,114 | 8 d | 46 d (no PO; fastest is Shenzhen Brightway, 46 d) | 38 d | $1,198,046 |
| SKU-0027 | Weighted Throw Blanket 15lb | 284 | 4 d | 14 d (no PO; Carolina Textile, 14 d) | 10 d | $230,273 |
| SKU-0058 | Sonic Electric Toothbrush | 188 | 11 d | 30 d (open PO from Shenzhen Brightway) | 19 d | $215,905 |
| SKU-0076 | Non-Slip Yoga Mat 6mm | 201 | 6 d | 25 d (open PO from Taichung Fitness Works) | 19 d | $138,823 |
| SKU-0041 | Ceramic Nonstick Cookware Set 10pc | 138 | 2 d | 10 d (only open PO is Ningbo's, 9 days overdue) | 8 d | $131,572 |

**Why each fires:** run-out date (`as_of + on_hand / d`) is before the next arrival, so there are days without
stock. SKU-0012 is the headline: the best seller has 8 days of stock and its fastest supplier needs 46 days.

## 2. Slow movers with cash tied up

| SKU | Product | d/day | On hand | Cover | Cash tied up |
|---|---|---|---|---|---|
| SKU-0119 | Adjustable Dumbbell Set 50lb | 8.8 | 3,353 | 380 d | $131,917 |
| SKU-0104 | Espresso Machine Deluxe | 8.8 | 2,984 | 340 d | $126,368 |
| SKU-0150 | Smart Baby Monitor HD (**dying**) | 1.3 | 2,600 | 2,028 d | $125,930 |
| SKU-0166 | LED Galaxy Projector Lamp (**dying**) | 5.1 | 5,200 | 1,011 d | $112,274 |
| SKU-0135 | Carry-On Spinner Suitcase | 2.7 | 1,221 | 450 d | $48,805 |

**Total: $545,293.**

**Why each fires:** cover is far above 120 days. Cash tied up = `(on_hand − d × 120) × unit_cost`. All five have
high unit costs ($50–$65, except the lamp at $24.50).

The two dying products sold normally until 80 days ago (baby monitor) and 75 days ago (projector lamp).
Then demand fell to 6–8% of normal. Their trend factor hits the 0.7 floor. The baby monitor still ranks #35 by
annual revenue (A class), which makes a good demo line: "an A product that stopped selling".

## 3. Consistently late supplier: SUP-08 Ningbo Harbor Trading (China)

- **History:** 276 received POs, 127 on time (**46%**). It averages **10.0 days late** (early deliveries count as 0),
  with a delay std dev of 10.3 days.

  Every other supplier is 75–97% on time and under 1.5 days late on average.
- **4 open POs past their expected date:**

  | SKU | Product | Due | Days overdue | Note |
  |---|---|---|---|---|
  | SKU-0041 | Ceramic Nonstick Cookware Set | 2026-11-29 | 9 | A class, also in scenario 1 |
  | SKU-0033 | Bamboo Bath Mat | 2026-11-24 | 14 | 60 days of cover |
  | SKU-0088 | Stoneware Pet Bowl Set | 2026-12-03 | 5 | 55 days of cover |
  | SKU-0142 | Patio String Lights 48ft | 2026-11-17 | 21 | 70 days of cover |

**Why each fires:** an open PO with `expected_at < as_of` is late. For a late PO, the app expects arrival at
`as_of` + Ningbo's 10-day average delay. Only SKU-0041 runs out before that. The other three have plenty of stock,
so their revenue at risk is $0, and they appear with a "late supplier" reason only.

Ningbo also has 19 open POs that are not yet due, on healthy products. The 10-day delay is already included in
their cover.

## 4. The cheapest supplier is the wrong choice: SKU-0093 Cast Iron Dutch Oven 6qt

The product is A class (#6, $3.16M a year), priced at $64 with a $28.80 standard cost. It has d = 232.2 units a
day and 4,179 on hand, which is **18.0 days of cover**. It has no open PO.

| | X: SUP-10 Saigon Home Goods (Vietnam) | Y: SUP-01 Great Lakes Housewares (US) |
|---|---|---|
| Unit cost | **$25.92** (10% under standard) | $31.10 (8% over standard) |
| Quoted lead time | 70 d | 12 d |
| History | 75% on time, 1.40 d late avg, sd 3.18 | 92% on time, 0.14 d late avg, sd 1.14 |
| Effective lead time | 71.4 d | 12.1 d |
| Safety stock | 1,239 | 448 |
| Order qty `d·(LT+14) + SS − on hand` | 16,887 | 2,339 |
| Purchase cost | $437,711 | $72,743 |
| Units short before arrival `d × (LT − cover)` | 232.2 × 53.4 ≈ 12,397 | 0 (arrives 6 days before run-out) |
| Lost gross margin `units short × (64 − unit cost)` | 12,397 × $38.08 = **$472,091** | $0 |
| **Total** | **$909,802** | **$72,743** |

**Why Y wins:** X saves $5.18 per unit. On Y's 2,339 units that is $12,116; even on X's own 16,887 units it is
$87,475. The margin X loses by leaving the product empty for about 53 days is $472,091, which dwarfs either
saving. X's purchase cost is also higher because a 70-day lead time forces an order of about 85 days of demand
instead of 26. The fair per-unit comparison is the $5.18 saving against the lost margin.

**Not in the priority view.** Y could deliver in 12.1 days, before the stock runs out at 18 days, so the
stock-out rule does not fire. The product appears in its recommendation page (and through "Ask the data").

## 5. Launches and decliners

Each launch has its first sale 12, 18 and 23 days before `as_of`. That is under 28 days of history, so the app
treats each one as new (low-confidence forecast). Each holds high launch stock on purpose. **None of them is
flagged.** SKU-0198 has 150 days of cover, which would count as excess for an established product.

| SKU | Product | First sale | d/day | Cover |
|---|---|---|---|---|
| SKU-0198 | Smart Mug Warmer | 12 days ago | 93.6 | 150 d |
| SKU-0199 | Cordless Pet Hair Vacuum | 18 days ago | 57.5 | 100 d |
| SKU-0200 | Silicone Travel Bottle Set | 23 days ago | 85.7 | 80 d |

Growth and decline are spread across the catalog: ~15% of products grow at +30–50% a year and ~12% decline at
−30–45% a year. The app's trend factor (last 90 days ÷ previous 90 days) picks this up, together with
seasonality.

## Background flags

There are also 7 ordinary B/C-class problems, so the list is not only the planted stories:

| SKU | Product | Problem |
|---|---|---|
| SKU-0070 | Packing Cubes Set of 6 | 30 d cover, only supplier needs 60 d → gap 30.5 d, $14,024 at risk |
| SKU-0019 | Retractable Dog Leash 16ft | 7 d cover, PO arrives in 16 d → $4,833 at risk |
| SKU-0157 | Silicone Bib Set 3pc | 2 d cover, PO arrives in 7 d → $1,554 at risk |
| SKU-0061 | Ceramic Table Lamp | 165 d cover → $11,431 cash tied up |
| SKU-0127 | Boar Bristle Hairbrush | 185 d cover → $7,222 cash tied up |
| SKU-0110 | High-Density Foam Roller 18in | 145 d cover → $4,066 cash tied up |
| SKU-0183 | Digital Luggage Scale | 210 d cover → $2,738 cash tied up |

**Flagged in total: 5 (scenario 1) + 5 (scenario 2) + 3 (scenario 3; SKU-0041 is already counted) + 7 (background)
= 20.**
