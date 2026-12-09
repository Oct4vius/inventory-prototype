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

1. Generate the sales and the PO history.
2. `aggregate.ts` turns the rows into the domain inputs, the same aggregation the SQL views do.
3. The real `estimateDemand` from `src/domain` gives the forecast `d`. `supplierReliability` and
   `effectiveLeadTimeDays` give each supplier's delay.
4. Set `on_hand = days of cover × d`.

The seed contains no business formula of its own. A planted scenario therefore keeps its margin on any `as_of`
date and in any season. A test checks this for December and June.

**Healthy products (180 of 200)** hold 35–90 days of cover, so they never count as excess (over 120 days).
Their next arrival is at least 7 days before they run out. That arrival is either an open PO (its expected date
plus the supplier's average delay) or, with no open PO, an order placed today with the fastest supplier.

The tests build a `ProductContext` per product and run the real `rankPriorities` and `recommendReorder`. They
check that exactly the planted products below are flagged, each for its intended rule, **20 in total**.

All numbers below come from those functions for `as_of = 2026-12-08`. With a different date, `d` moves with the
season, so every dollar figure moves too. Cover days and which products are flagged stay the same.

## 1. Top sellers about to stock out

All five are A class, and `stockout-risk` fires for each. Each one runs out well before its next stock arrives.

| SKU | Product | d/day | Cover | Runs out | Next delivery | Days without stock | Revenue at risk |
|---|---|---|---|---|---|---|---|
| SKU-0012 | Insulated Steel Tumbler 20oz (#1 seller) | 859 | 7 d | Dec 15 | Jan 23 (no PO; order today from Shenzhen Brightway, 46 d) | 39 | $937,766 |
| SKU-0027 | Weighted Throw Blanket 15lb | 213 | 3 d | Dec 11 | Dec 22 (no PO; order today from Carolina Textile, 14 d) | 11 | $185,344 |
| SKU-0058 | Sonic Electric Toothbrush | 145 | 10 d | Dec 18 | Jan 7 (PO-02495 from Shenzhen Brightway) | 20 | $170,705 |
| SKU-0041 | Ceramic Nonstick Cookware Set 10pc | 104 | 1 d | Dec 9 | Dec 18 (PO-02339 from Ningbo, 9 days overdue, + 10 d usual delay) | 9 | $111,400 |
| SKU-0076 | Non-Slip Yoga Mat 6mm | 156 | 6 d | Dec 14 | Jan 2 (PO-02494 from Taichung Fitness Works) | 19 | $106,995 |

**Why each fires:** the run-out date (`as_of + floor(on_hand / d)`) is before the next delivery, so there are
days without stock. Revenue at risk = `d × days without stock × price`. SKU-0012 is the headline: the best seller
has 7 days of stock and its fastest supplier needs 46 days. SKU-0041 also carries `late-supplier` (scenario 3).

## 2. Slow movers with cash tied up

`excess-stock` fires for all five.

| SKU | Product | d/day | On hand | Cover | Excess units | Cash tied up |
|---|---|---|---|---|---|---|
| SKU-0150 | Smart Baby Monitor HD (**dying**) | 1.3 | 2,600 | 2,028 d | 2,446 | $125,920 |
| SKU-0166 | LED Galaxy Projector Lamp (**dying**) | 5.1 | 5,200 | 1,011 d | 4,582 | $112,259 |
| SKU-0119 | Adjustable Dumbbell Set 50lb | 6.5 | 2,477 | 380 d | 1,694 | $97,405 |
| SKU-0104 | Espresso Machine Deluxe | 6.7 | 2,291 | 340 d | 1,482 | $96,997 |
| SKU-0135 | Carry-On Spinner Suitcase | 3.9 | 1,741 | 450 d | 1,276 | $69,542 |

**Total: $502,123.**

**Why each fires:** cover is far above 120 days. Excess units = `floor(on_hand − d × 120)`, and cash tied up is
excess units × standard unit cost. All five have high unit costs ($50–$65, except the lamp at $24.50).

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

**Why each fires:** `late-supplier` fires for an open PO with `expected_at < as_of`. For a late PO, the app
expects arrival at `as_of` + Ningbo's 10-day average delay (Dec 18). Only SKU-0041 runs out before that. The other
three have plenty of stock, so their impact is $0 ("Current stock covers the delay"). They appear at the bottom of
the list with the late-supplier reason only.

Ningbo also has 19 open POs that are not yet due, on healthy products. The 10-day delay is already included in
their cover.

## 4. The cheapest supplier is the wrong choice: SKU-0093 Cast Iron Dutch Oven 6qt

The product is A class (#6, $3.16M a year), priced at $64 with a $28.80 standard cost. It has d = 179.8 units a
day and 2,338 on hand, which is **13.0 days of cover**. It has no open PO.

Figures from the real `recommendReorder`:

| | X: SUP-10 Saigon Home Goods (Vietnam) | Y: SUP-01 Great Lakes Housewares (US) |
|---|---|---|
| Unit cost | **$25.92** (10% under standard) | $31.10 (8% over standard) |
| Quoted lead time | 70 d | 12 d |
| History | 75% on time, 1.40 d late avg, sd 3.18 | 92% on time, 0.14 d late avg, sd 1.14 |
| Effective lead time (quoted + rounded delay) | 71 d (arrives Feb 17) | 12 d (arrives Dec 20) |
| Own order qty `d·(LT+14) + SS − on hand`, at least the MOQ | 13,920 | 2,692 |
| Purchase cost on the common quantity (13,920, the largest order) | $360,806 | $432,912 |
| Units short before arrival `d·LT − units available by then` | 179.8 × 71 − 2,338 ≈ 10,428 | 0 (arrives 1 day before run-out) |
| Lost gross margin `units short × (price − standard cost)` | 10,428 × $35.20 = **$367,082** | $0 |
| **Total** | **$727,889** | **$432,912 (chosen)** |

**Why Y wins:** on the same 13,920 units, X is $72,106 cheaper ($5.18 a unit). X also arrives 59 days later, and
the gross margin lost while the product is out of stock is $367,082. That is five times the saving, so Y wins
by $294,977. The app writes it this way: "Saigon Home Goods is $72,106 cheaper for the same quantity but
arrives 59 days later, costing ~$367,082 more in lost margin."

**Reorder now, but not in the priority view.** The 2,338 units on hand are below Y's reorder point of 2,512
(`d × 12 + 354` safety stock, about 14 days of cover), so `recommendReorder` says "Reorder now: order 2,692 units
from Great Lakes Housewares ($83,721)". Ordered today, Y delivers on Dec 20, one day before the stock runs out on
Dec 21, so the stock-out rule does not fire. Picking X instead would leave the shelf empty for 58 days: that is
the point of the scenario. The product appears on its recommendation page (and through "Ask the data").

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
−30–45% a year. The app's trend factor (last 90 days ÷ the same 90 days a year earlier) picks this up without
mistaking the season for growth: in December, 21 products sit at the 1.3 cap and 19 at the 0.7 floor, and the
catalog average is 1.03.

## Background flags

There are also 7 ordinary B/C-class problems, so the list is not only the planted stories:

| SKU | Product | Rule | Problem |
|---|---|---|---|
| SKU-0070 | Packing Cubes Set of 6 | stockout-risk | 30 d cover, only supplier needs 60 d → 30 days without stock, $19,516 at risk |
| SKU-0019 | Retractable Dog Leash 16ft | stockout-risk | 7 d cover, PO arrives Dec 24 → 9 days without stock, $3,898 at risk |
| SKU-0157 | Silicone Bib Set 3pc | stockout-risk | 2 d cover, PO arrives Dec 15 → 5 days without stock, $1,308 at risk |
| SKU-0061 | Ceramic Table Lamp | excess-stock | 165 d cover → $9,498 cash tied up |
| SKU-0127 | Boar Bristle Hairbrush | excess-stock | 184 d cover → $5,771 cash tied up |
| SKU-0183 | Digital Luggage Scale | excess-stock | 210 d cover → $3,766 cash tied up |
| SKU-0110 | High-Density Foam Roller 18in | excess-stock | 144 d cover → $3,010 cash tied up |

**Flagged in total: 5 (scenario 1) + 5 (scenario 2) + 3 (scenario 3; SKU-0041 is already counted) + 7 (background)
= 20.**
