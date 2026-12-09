# Demo script (5 minutes)

**Before the call**
- Sign in at https://inventory-prototype-eight.vercel.app (the test email is in the README; the password was sent with the link). Keep two tabs open:
  **Priorities** and **Ask the data**.
- Ask one question about 2 minutes before, to warm up the server and the model (the free tier of the model
  gateway can be slow on the first call).
- Figures below are for data as of Dec 8, 2026. If the data was re-seeded, the stories are the same and the
  dollars move a little.

---

## 0:00 – 0:30 · The problem

> "The ops team plans 200 products in spreadsheets. Top sellers run out, slow movers tie up cash, and they
> find out too late. This is the screen the operations lead opens every morning: what needs action today,
> and how much money is at stake."

## 0:30 – 1:45 · Priorities (home)

- Point at the cards: **$1.5M revenue at risk**, **$524K cash tied up**, **20 products need action**,
  **4 late purchase orders**.
- > "The list is ranked by money, not by alerts. Each product says why it's here in plain language."
- Row 1, **SKU-0012 Insulated Steel Tumbler**: our best seller has 7 days of stock, and the fastest supplier
  needs 46 days. **$937,766** of revenue at risk.
- Click the **Excess stock** filter: slow movers and the cash they hold. Click **All** again.
- Scroll to **Orders to place today**: routine reorders that are not a risk yet, so the team doesn't forget them.
- Open **How this is calculated**:
  > "Every formula and threshold is here, from the same config file the code uses. Nothing is hidden."

## 1:45 – 2:45 · Recommendation (SKU-0093)

- In **Orders to place today**, click **SKU-0093 Cast Iron Dutch Oven**.
- > "Order 2,692 units from Great Lakes Housewares. But there's a cheaper supplier, so why not that one?"
- Point at the comparison: Saigon Home Goods is **$72K cheaper** on the same quantity but arrives **59 days
  later**. The shelf would be empty and we'd lose **$367K of margin**. The cheap supplier costs five times what
  it saves.
- > "The app weighs both in dollars, so the trade-off is one number the ops lead can defend."

## 2:45 – 4:15 · Ask the data

- Click the suggestion **"What should I order today, and from which supplier?"** While it runs (about 20 s):
  > "The AI doesn't compute anything. It picks from six read-only data tools and explains what they return.
  > It can't write SQL."
- On the answer: a short lead-in, then the five largest orders as a numbered list.
- Scroll down: **How the answer was reached**, then **Data behind this answer**: each tool, its parameters
  and the exact rows. > "Every figure in the answer is in these tables. Nothing is made up."
- Type **"What will our revenue be next quarter?"**:
  > "No tool forecasts revenue, so it says so plainly instead of guessing."
  (If time is short, skip this one.)

## 4:15 – 5:00 · How it's built, and next

- > "The rule is code computes, AI explains. Over 400 tests cover the formulas and edge cases. Twelve golden
  > questions check the AI against the same numbers the code computes, including a prompt-injection attempt.
  > Every table is locked down with row-level security, and the AI key never reaches the browser."
- > "Next: connect real ERP data, turn a recommendation into a draft PO, and improve the forecast with
  > promotions and retailer orders."

---

**If something goes wrong**
- The answer is slow or fails: say "the model runs on a free tier with rate limits", and show the earlier
  answer still on screen or ask again. The rest of the app doesn't depend on the model.
- Questions about a formula: open **How this is calculated** or `docs/assumptions.md`.
