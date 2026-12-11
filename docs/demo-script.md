# Demo script (5 minutes)

Covers the three things Nine-67 asked for: **business outcome and ROI**, **UI/UX polish**, and **AI-native
building with a human in the loop**.

**Before the call**
- Sign in at https://inventory-prototype-eight.vercel.app (the test email is in the README; the password was
  sent with the link). Open three tabs: **Priorities**, **Ask the data**, and the GitHub repo's commit list.
- Ask one question about 2 minutes before, to warm up the model (the gateway's free tier can be slow on the
  first call).
- Figures below are for data as of Dec 11, 2026. If the data was re-seeded, the stories are the same and the
  dollars move a little.

---

## 0:00 – 0:30 · The problem and the outcome

Start on **Priorities**, already signed in. Greeting: about 5 seconds, then straight into the problem.

> "Hi, I'm Octavio. This is Inventory Intelligence, the take-home for Nine-67."

> "The ops team plans 200 products in spreadsheets. Top sellers run out, slow movers tie up cash, and they
> find out too late. This is the screen the operations lead opens every morning. The outcome: they act before
> the stock-out, not after."

## 0:30 – 1:30 · Priorities: where the money is

- Point at the cards: **$1.5M revenue at risk**, **$526K cash tied up**, **20 products need action**.
- > "Ranked by money, not by alerts. Each row says why in one sentence."
- Row 1, **SKU-0012 Insulated Steel Tumbler**: the best seller has 8 days of stock and its fastest supplier needs
  46 days. **$917,519** of revenue at risk. > "If we see this today, we can still act."
- UX beat: click **Excess stock**, then **All**. > "Filters are instant and every view is a link you can share."
- Open **How this is calculated** for a second: > "Every formula and threshold, straight from the config the
  code uses." Close it.

## 1:30 – 2:20 · Recommendation: one decision, $296K

- In **Orders to place today**, click **SKU-0093 Cast Iron Dutch Oven**.
- > "The cheapest supplier saves $72K. But it arrives 59 days later, and we'd lose $368K of margin with an empty
  > shelf. The app recommends the faster supplier: one decision, about $296K better, explained in dollars."

## 2:20 – 3:30 · Ask the data: AI that shows its work

- Click the suggestion **"What should I order today, and from which supplier?"** While it runs (about 20 s):
  > "The AI never computes a number. It picks from six read-only data tools and explains what they return.
  > It can't write SQL."
- On the answer: the lead-in and the five largest orders, numbered.
- Scroll to **Data behind this answer**: > "Every figure is in these tables, the same rows the AI read."

## 3:30 – 4:30 · How I built it: AI-native, human in the loop

- > "I built it with Claude Code. I wrote the rules first: layers, security, and 'code computes, AI explains'.
  > I approved the schema and every formula before code. Up to four agents built in parallel, and I reviewed every
  > diff before it merged."
- Show the commit list: > "About 90 small commits, each marked as co-authored by the AI. Nothing hidden."
- One catch story (pick one):
  - > "The first demand trend compared the last 90 days with the 90 before, so December looked like growth and
    > every forecast was inflated. Review caught it, and I approved the change to year over year."
  - > "Testing in production, that question took 55 seconds. We redesigned the tool so it takes one round, and
    > added an eval that fails if it gets slow again."
- > "Over 430 tests, 12 golden questions against the real model with answers taken from the code, and security
  > tests on every table."

## 4:30 – 5:00 · The return, and next

- > "On this data: $1.5M of revenue at risk visible before it's lost, $526K of cash to free up, and single decisions
  > worth hundreds of thousands. It costs about a cent per AI question to run."
- > "Next: connect the real ERP data, turn a recommendation into a draft PO, and measure stock-out days and
  > excess before and after in a pilot."
- Close: > "Thanks for watching. Happy to go deeper on any part."

---

**If something goes wrong**
- The answer is slow or fails: "the model runs on a free tier with rate limits." Ask again, or move on; the rest
  of the app doesn't depend on the model.
- Questions about a formula: open **How this is calculated** or `docs/assumptions.md`.
- Asked about ROI assumptions: the dollars come from the app; the only assumption is a 20% carrying cost on
  excess stock (in the one-page note, labelled). Revenue at risk is revenue, not profit.
