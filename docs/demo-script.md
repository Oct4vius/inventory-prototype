# Demo script (5 minutes)

Covers the three things Nine-67 asked for: **business outcome and ROI**, **UI/UX polish**, and **AI-native
building with a human in the loop**.

How to read it: **▶** is what you do on screen. The lines under **Say** are what you say, one sentence per line.
Figures are for data as of Dec 11, 2026.

## Before recording

- Sign in at https://inventory-prototype-eight.vercel.app (test email in the README; password sent with the link).
- Open three tabs: **Priorities**, **Ask the data**, and the GitHub repo's **commit list**.
- About 2 minutes before: ask one question in Ask the data, to warm up the model.
- Browser full screen, zoom 110–125%, notifications off.

---

## 1 · Hello and the problem · 0:00 – 0:30

▶ Start on **Priorities**.

**Say**

Hi, I'm Octavio. This is Inventory Intelligence, the take-home for Nine-67.

The ops team plans 200 products in spreadsheets.

Top sellers run out, slow movers tie up cash, and they find out too late.

This is the screen the operations lead opens every morning.

The outcome: they act before the stock-out, not after.

---

## 2 · Priorities: where the money is · 0:30 – 1:30

▶ Point at the four cards at the top.

**Say**

**$1.5 million** of revenue at risk. **$526 thousand** of cash tied up. **20 products** need action today.

The list is ranked by money, not by alerts. Each row says why in one sentence.

▶ Point at row 1: **Insulated Steel Tumbler**.

**Say**

Our best seller has **8 days** of stock. Its fastest supplier needs **46 days**.

That's **$917 thousand** of revenue at risk. If we see it today, we can still act.

▶ Click **Excess stock**, then **All**.

**Say**

Filters are instant, and every view is a link you can share.

▶ Click **How this is calculated**. Wait one second. Close it.

**Say**

Every formula and threshold, straight from the config the code uses.

---

## 3 · One decision worth $296K · 1:30 – 2:20

▶ Scroll to **Orders to place today**. Click **Cast Iron Dutch Oven** (SKU-0093).

**Say**

The cheapest supplier saves **$72 thousand**.

But it arrives **59 days** later, and we'd lose **$368 thousand** of margin with an empty shelf.

So the app recommends the faster supplier.

One decision, about **$296 thousand** better, explained in dollars.

---

## 4 · Ask the data: AI that shows its work · 2:20 – 3:30

▶ Go to **Ask the data**. Click the suggestion **"What should I order today, and from which supplier?"**

**Say** (while it runs, about 20 seconds)

The AI never computes a number.

It picks from six read-only data tools and explains what they return.

It can't write SQL.

▶ When the answer appears, point at the first line and the numbered list.

**Say**

A short answer first, then the five largest orders.

▶ Scroll down to **Data behind this answer**.

**Say**

Every figure is in these tables: the same rows the AI read.

---

## 5 · How I built it · 3:30 – 4:30

**Say**

I built it with Claude Code.

I wrote the rules first: layers, security, and "code computes, AI explains".

I approved the schema and every formula before any code.

Up to four agents built in parallel, and I reviewed every change before it merged.

▶ Switch to the **GitHub commit list** tab.

**Say**

About 100 small commits, each marked as co-authored by the AI. Nothing hidden.

One example of review catching a bug:

The first demand trend compared the last 90 days with the 90 before.

So December looked like growth, and every forecast was too high.

Review caught it, and I approved the change to year over year.

Over 430 tests, 12 golden questions against the real model, and security tests on every table.

---

## 6 · The return, and next · 4:30 – 5:00

▶ Switch back to **Priorities**.

**Say**

On this data: **$1.5 million** of revenue at risk, visible before it's lost.

**$526 thousand** of cash to free up.

And single decisions worth hundreds of thousands.

It costs about one cent per AI question to run.

Next: connect the real ERP data, turn a recommendation into a draft purchase order, and measure the results in a
pilot.

Thanks for watching. Happy to go deeper on any part.

---

## If something goes wrong

- **The AI answer is slow or fails:** say "the model runs on a free tier with rate limits", ask again or move on.
  The rest of the app doesn't depend on the model.
- **Asked about a formula:** open **How this is calculated**, or `docs/assumptions.md`.
- **Asked about the ROI numbers:** the dollars come from the app. The only assumption is a 20% yearly carrying cost
  on excess stock (labelled in the one-page note). Revenue at risk is revenue, not profit.
- **Another catch story, if asked:** "Testing in production, the order question took 55 seconds. We redesigned the
  tool so it takes one round, and added an eval that fails if it gets slow again."
