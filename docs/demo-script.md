# Demo script (5 minutes)

Covers the three things Nine-67 asked for: **business outcome and ROI**, **UI/UX polish**, and **AI-native
building with a human in the loop**.

Written like a screenplay. *Italic lines in brackets* are actions on screen; never say them. Everything under
**OCTAVIO** is said word for word. Numbers are written the way they are spoken. Figures are for data as of
Dec 11, 2026. About 600 spoken words: 5 minutes at a calm pace, with the clicks and the AI's wait.

## Before recording

- Sign in at https://inventory-prototype-eight.vercel.app (test email in the README; password sent with the link).
- Open three tabs: **Priorities**, **Ask the data**, and the GitHub repo's **commit list**.
- About 2 minutes before: ask one question in Ask the data, to warm up the model.
- Browser full screen, zoom 110–125%, notifications off. Camera bubble bottom left.

---

## SCENE 1 · THE PROBLEM · 0:00 – 0:30

*[Priorities is on screen. Look at the camera.]*

**OCTAVIO**

Hi, I'm Octavio. This is Inventory Intelligence, my take-home for Nine-67.

Here's the problem.

The ops team plans two hundred products in spreadsheets.

Their top sellers run out, their slow movers tie up cash, and they find out too late.

So I built the screen the operations lead opens every morning.

The goal is simple: act before the stock-out, not after it.

---

## SCENE 2 · PRIORITIES · 0:30 – 1:30

*[Move the mouse over the four cards at the top, left to right.]*

**OCTAVIO**

Up top, the money.

One point five million dollars of revenue at risk.

Five hundred twenty-six thousand dollars of cash tied up in slow stock.

And twenty products that need action today.

*[Move the mouse down to the list.]*

Below, the list is ranked by money, not by alerts.

And every row tells you why, in one sentence.

*[Point at row 1, Insulated Steel Tumbler.]*

Look at the first one.

Our best seller, this tumbler, has eight days of stock left.

Its fastest supplier needs forty-six days.

That's nine hundred seventeen thousand dollars of revenue at risk.

If we see it today, we can still do something about it.

*[Click Excess stock. Pause one second. Click All.]*

Filters are instant, and every view is a link you can share with the team.

*[Click How this is calculated.]*

And if anyone asks where a number comes from, it's all here.

Every formula and every threshold, straight from the same config the code uses.

*[Close the panel.]*

---

## SCENE 3 · ONE DECISION · 1:30 – 2:20

*[Scroll down to Orders to place today. Click Cast Iron Dutch Oven.]*

**OCTAVIO**

Now, one real decision.

This Dutch oven needs a reorder today, and it has two suppliers.

*[Point at the supplier comparison.]*

The cheaper one saves seventy-two thousand dollars.

But it arrives fifty-nine days later.

And while the shelf is empty, we'd lose three hundred sixty-eight thousand dollars of margin.

*[Point at the recommendation card.]*

So the app recommends the faster supplier.

That one decision is worth about two hundred ninety-six thousand dollars.

And the reasons are right here, in dollars.

---

## SCENE 4 · ASK THE DATA · 2:20 – 3:30

*[Click the Ask the data tab.]*

**OCTAVIO**

Now, the AI part.

*[Click the suggestion "What should I order today, and from which supplier?"]*

I'll ask: what should I order today, and from which supplier?

*[While it runs. It takes about twenty seconds.]*

While it works, here's the key rule.

The AI never computes a number.

It can only pick from six read-only data tools, run them, and explain what they return.

It can't write SQL, and it can't change anything.

*[If it is still running:]*

It takes a few seconds because it calls the tools, then reads the results.

*[The answer appears. Point at the first line, then the numbered list.]*

Here's the answer.

A short summary first, then the five biggest orders.

*[Scroll down to Data behind this answer.]*

And this is the part I care about most.

Every number in that answer is in these tables. The same rows the AI read.

So you never have to take the AI's word for it.

---

## SCENE 5 · HOW I BUILT IT · 3:30 – 4:30

*[Look at the camera.]*

**OCTAVIO**

Quickly, how I built it.

I used Claude Code, but I stayed in charge.

I wrote the rules first: clean layers, security, and one principle. Code computes, AI explains.

I approved the database design and every formula before any code was written.

Then up to four AI agents built in parallel, and I reviewed every change before it went in.

*[Switch to the GitHub commit list tab. Scroll slowly.]*

Here's the history. About a hundred small commits, each one marked as co-authored by the AI.

Nothing hidden.

One example of why review matters.

The first demand forecast compared the last ninety days with the ninety days before.

In December, that looks like growth, so every forecast came out too high.

Review caught it, and I approved the change to compare with the same period last year.

All of it is covered by over four hundred thirty tests, twelve test questions against the real AI model, and
security tests on every table.

---

## SCENE 6 · THE RETURN · 4:30 – 5:00

*[Switch back to the Priorities tab.]*

**OCTAVIO**

So, the return.

On this data, one point five million dollars of revenue at risk, visible before it's lost.

Five hundred twenty-six thousand dollars of cash to free up.

And single decisions worth hundreds of thousands.

Each AI question costs about one cent.

Next: connect the real ERP data, turn a recommendation into a draft purchase order, and measure the results in a
pilot.

*[Look at the camera.]*

Thanks for watching. Happy to go deeper on any part.

*[Stop recording.]*

---

## IF SOMETHING GOES WRONG

**The AI is still running after about forty seconds** *[Go on to Scene 5; come back to the answer at the end.]*

> It's taking longer than usual. The model runs on a free tier with rate limits. While it finishes, let me show
> you how I built it.

**The AI answer fails** *[Go on to Scene 5.]*

> The model's free tier hit its limit. That's fine: the rest of the app doesn't depend on it. We can try it
> again live.

## IF THEY ASK (live Q&A)

**"Where does this number come from?"** *[Open How this is calculated.]*

> Every number comes from SQL or a tested function. The formulas and thresholds are all in this panel, and in
> the assumptions document in the repo.

**"Are the ROI numbers real?"**

> The dollars come straight from the app. The only assumption is a twenty percent yearly cost of holding excess
> stock, and it's labelled in the one-page note. Revenue at risk is revenue, not profit.

**"What else did review or testing catch?"**

> Testing in production, the order question took fifty-five seconds. We redesigned the tool so it answers in one
> round, and added a test that fails if it gets slow again.

**"Why GPT and not Claude?"**

> I couldn't top up the Anthropic account in time, so it runs GPT five point two through Vercel's AI Gateway.
> The same code calls Claude directly; the model id is one line in the config. It passes all twelve test
> questions at about one cent each.
