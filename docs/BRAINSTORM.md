# Brainstorm: Track 1, Investor Marketplace

> **This file is history.** Build from [SPEC.md](SPEC.md) and [SCORING.md](SCORING.md). Where they differ from anything here, they win.

Working notes, not the decision log. Settled choices get moved to the decision log later.

Status labels: **Decided** (agreed), **Proposed** (suggested, not agreed yet), **Open** (needs an answer).

## The problem

Maya flips some houses and rents out others. About 40 listings arrive each week, and she has 10 minutes to pick the 3 worth a closer look. Her spreadsheet is slow and buries the good deals.

**The test for every feature:** does it help Maya pick her 3, faster or with more confidence? If not, cut it.

## Must-haves from the brief

- [ ] See the listings and narrow them down fast
- [ ] Open a listing and understand in under a minute if it is a good deal, and why
- [ ] Shortlist that survives a refresh and a redeploy
- [ ] At least two return measures, with visible assumptions and tests
- [ ] Deployed URL with no login wall (or a demo account)
- [ ] Usable mobile layout
- [ ] README, decision log, AI log, full AI history, 3 to 5 minute video

## Workflow

- **Decided:** Track 1.
- **Decided:** Brainstorm in chat, do most of the coding in T3 Code.
- **Decided:** Support both desktop and mobile, with a way to preview mobile.
- **Decided:** Automated tests click through the whole interface at phone size.
- **Proposed:** One responsive app. Build each screen for desktop and mobile together, not desktop first and converted later.
- **Proposed:** Build the database schema, deal math and app shell in one thread, then split the screens across threads.
- **Proposed:** Deploy a bare version in the first hour, so it can be checked on a real phone from the start.
- **Reminder:** Save the AI history from every thread and subagent as we go.

## Stack (decided Dec 30)

| Piece | Pick | Why |
| --- | --- | --- |
| App | Next.js + TypeScript | Frontend and backend in one repo |
| UI | Tailwind + shadcn/ui | Fast responsive layouts |
| Database | Neon Postgres + Drizzle | Shortlist survives refreshes and redeploys |
| Hosting | Vercel | Free for personal projects |
| Math tests | Vitest | Quick checks on the formulas |
| Interface tests | Playwright | Same tests at desktop, iPhone and Android sizes |

Playwright imitates a phone and is not a real one, so finish with a pass by hand on a real phone.

## What we noticed in the seed data

30 listings, no blank fields. "Spread" here means ARV minus price minus repairs, before any other costs.

- 8 listings pass the 70% rule (price at or below 70% of ARV, minus repairs): P004, P011, P017, P021, P022, P023, P024, P029. P022 is already pending.
- P010 and P014 have a negative spread, so they lose money as flips.
- 5 listings are pending: P009, P012, P022, P025, P028.
- 5 listings are marked "New" after 46 to 87 days: P008, P015, P021, P023, P029.
- P029 is a 4-bed duplex in 872 sq ft. P007 has 5 beds and 1 bath in 1,299 sq ft.
- P021 has the largest spread and the highest rent yield (about 21% a year on price plus repairs, before expenses). It may be a great deal or a bad estimate.

## Arsha's plan (from [Idea History](IDEA_HISTORY.md), entry 2)

- **Cards:** each house is a card with flip profit and rental profit side by side.
- **Top 3:** the system's picks are sorted first and impossible to miss.
- **Flip math:** spread, minus closing, holding and selling costs, gives pre-tax profit. This is the first thing we rank on.
- **Rental math:** price plus repairs is the cost. Rent minus vacancy, maintenance and other costs is the annual cash flow. Also show years to break even.
- **Detail view:** a Flip tab and a Rental tab, each with a breakdown, an explanation and controls.
- **Adjustable estimates:** a slider with a text box for every estimate. The listing's own numbers are the starting point.
- **Days listed:** a sign of how negotiable the price is.
- **Local context:** state or national averages, or nearby listings, to set closing, holding and vacancy costs.

## Analysis of the plan (all proposed)

- **Flip and rental profit use different units.** Flip is one-time, rental is per year. Label both clearly and never add the raw numbers together. (An earlier idea, a switch between a Flip ranking and a Rental ranking, was rejected by Arsha. See "One ranking per house".)
- **Profit, margin and ROI are different.** Profit is dollars. Margin is profit / sale price. ROI is profit / cash put in. The ranking changes depending on which we use.
- **Nearby listings can't set local rates.** 30 invented listings across 7 cities, with no sale history, no sold prices and no before/after condition. Use sourced state or national defaults that Maya can change.
- **Days listed is not time to sell.** It is how long this unrepaired house has sat so far. Use it as a "room to negotiate" hint, not as a holding-time input. A long wait can also mean a hidden problem.
- **Don't bake in a discount.** Show the most Maya can pay and still hit her target profit, next to the asking price.
- **Many homes for sale does not mean high rental vacancy.** Use the Census rental vacancy rate.
- **Missing rental costs:** property tax, insurance, property management, and the mortgage if there is one.

### One ranking per house

**Decided (Arsha):**
- One list that ranks each house as a deal. No separate flip and rental rankings.
- The app does not tell Maya to flip or to rent. It shows both, and she chooses.
- Each house shows: one-time flip profit, yearly rental profit, years to break even, and years of rent to equal the flip profit.

- Maya sets her own flip and rental targets. Changing them rescores every house and filters out the ones that miss.

> **The final model is in [SCORING.md](SCORING.md). Everything on scoring below is history.**

### Current scoring model: 0 to 100 (Arsha, Dec 30)

**Decided (Arsha):** replaces the target-based score below. Full text in [Idea History](IDEA_HISTORY.md), entry 5.

- Each return becomes a 0 to 100 score: `100 * (1 - 0.5 ^ (r ^ p))`, where r = return / typical return. Break-even is 0, a typical deal is 50.
- Flip: typical 6%, exceptional 40%, p = 0.77. Rental: typical 7.4%, exceptional 11%, p = 3.7.
- House score = `H + k * (100 - H) * L / 100`. H is the higher score, L the lower, k = 0.3.
- Both returns zero or negative: reject.

**Checked:** both p values and the worked example (83, 76, 87) are right. The 7.4% matches the Q3 2026 average single-family cap rate from [Arbor and Chandan](https://www.credaily.com/briefs/single-family-rental-cap-rates-hit-7-4-as-rents-pick-up/), a net figure like ours. The 6%, 40% and 11% have no source yet.

**Test on the 25 non-pending listings** (placeholder costs, all cash):

| Rank | House | Flip return | Rental return | Flip score | Rental score | House score |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | P021 | 57% | 13.6% | 98.0 | 99.9 | 99.9 |
| 2 | P023 | 60% | 9.4% | 98.3 | 80.9 | 98.7 |
| 3 | P004 | 44% | 11.7% | 95.9 | 97.7 | 98.4 |

- Same three houses on top in all 12 stress cases (repairs +20%, ARV down 5 or 10%, rent -10%).
- The top is crowded: 9 of 25 score above 90.
- The top 4 are identical, in the same order, for k from 0 to 0.5. So k is a weak control for Maya.
- The rental score is steep. For P026, moving running costs by 5% of rent moves its rental score from 63 to 51 or 74.

**Changes suggested (proposed):**

1. ~~Keep Maya's own targets as the filter.~~ Replaced by the update below: targets drive the score and nothing is cut.
2. Divide flip profit by all cash put in, not only the purchase price, so repair-heavy houses don't look better than they are. The flip typical must then use the same basis.
3. Treat financing the same way on both sides: all cash for the score, loans in the detail view.
4. Call the 95-point level "exceptional", not "top 5%", until there is data behind it.
5. Always show the real returns and dollars beside the score. Cap the displayed score at 99.

### Update: Maya's targets drive the score (Arsha, Dec 30)

Where this differs from the section above, this one wins. Full text in [Idea History](IDEA_HISTORY.md), entry 6.

**Decided (Arsha):**
- r = return / **Maya's target**. A score of 50 on the flip or rental means "meets my target".
- No cutoff. A house below target scores lower but stays in the list.
- Maya can change both targets and every cost estimate (repairs, resale value, rent, holding and so on). Any change rescores the houses.

**Problem found in testing:** the pasted formula recalculates p from the target. For any return above the "top 5%" line, raising the target then *raises* the score. Flip return is on all cash put in here.

| Flip target | P021 (48% flip), p recalculated | P021, p fixed at 0.77 |
| --- | --- | --- |
| 6% | 96.8 | 96.8 |
| 10% | 97.4 | 90.3 |
| 20% | 98.8 | 74.4 |
| 30% | 100.0 | 63.1 |

It also breaks when the target reaches 40% (flip) or 11% (rental), and gets extreme just below.

**Fix (proposed):** keep p fixed at 0.77 for flips and 3.7 for rentals. Then a higher target always lowers scores, no target breaks the formula, and a 9% rental against a 10% target scores 37 instead of 13. The trade-off: "95" no longer lines up with 40% and 11%, two figures that had no source anyway.

With fixed p, targets of 10% and 8%, and k = 0.3, the top 3 are P021 (99.5), P004 (95.6) and P023 (93.1). 13 of 25 houses meet at least one target. Across the 7 target pairs tried, P021 is always first and P004 is always in the top 3. The remaining spot goes to P023 or P024.

**Narrowing the list without a cutoff (proposed):** pin the top 3, then draw a line in the list between houses that meet at least one target and those that don't. Add normal filters for city, price, beds and type. Base the line on the higher of the two scores, not the house score: two scores of 45 combine to 52.

**Default targets (proposed):** 10% flip, 8% rental.

### Earlier scoring idea (superseded, kept for the decision log)

**Method: score each strategy against its own target.** Arsha likes the approach. The quarter weight in step 3 is still **Proposed**.

1. Flip score = flip ROI / target flip ROI (placeholder target 20%).
2. Rental score = yearly return on cost / target return (placeholder target 8%).
3. House score = the stronger score + one quarter of the weaker one. Negative scores count as 0.

On the flip and rental scores, 1.0 means "meets the target". The combined house score can pass 1.0 even when both sides miss (P008: 0.89 + 0.25 x 0.79 = 1.09), so **never filter on the house score**.

**Filter rule (proposed):** keep a house if it meets at least one target. With 20% and 8% that keeps 11 of the 25 available houses. The other 14 stay reachable behind a "show the ones that missed" link, because the inputs are estimates.

**Why stronger plus a quarter of the weaker:**
- Maya can only do one thing with a house at a time, so the stronger option carries the score.
- The weaker option is a backup plan, so it earns a bonus. The bonus can never be more than 25% of the stronger score.
- A plain average would punish a great flip for being a poor rental.
- 25% is a choice, not a formula from the industry. At about 30% P021 passes P023 for first. The top 3 houses are the same from 0% to 100%.

The quarter weight rewards a house that works both ways without punishing one that is excellent at only one. It is a judgment call, so show it in the app.

| Method | Verdict |
| --- | --- |
| Larger dollar amount | Rejected. A one-time profit nearly always beats one year of rent, and big houses beat efficient ones. |
| Add or average the dollars | Rejected. Mixes one-time money with yearly money. |
| Average of the two rank positions | Weak. Only says best of this batch, so it always finds a "winner" even in a bad week. |
| Convert both to today's dollars over 5 years | Sound in theory, but needs guesses about future value and is hard to explain in 30 seconds. |
| **Score against a target** | **Suggested.** Same scale, explainable, and can say that nothing this week is good enough. |

Results with the placeholder assumptions below, pending listings left out:

| Rank | House | Flip profit | Flip ROI | Rent profit / year | Return on cost | Break even | Rent years to equal flip profit | Score |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | P023 | $80k | 51% | $14k | 9.2% | 10.9 yrs | 5.7 | 2.84 |
| 2 | P021 | $108k | 48% | $29k | 13.4% | 7.5 yrs | 3.7 | 2.82 |
| 3 | P004 | $64k | 37% | $20k | 11.5% | 8.7 yrs | 3.3 | 2.20 |

- P023 and P021 are effectively tied and swap places easily. The same three houses stayed on top across 12 pairs of targets, 12 stress cases (repairs +20%, ARV down 5 or 10%, rent -10%) and weights from 0 to 1.
- Of the 25 non-pending houses: 6 meet both targets, 3 only flip, 2 only rent, 14 neither.
- P023 is one of the listings with a doubtful "New" status (87 days), so it needs a "verify" flag even at rank 1.

**Two meanings of "years to equal the flip":** years of rent that add up to the flip profit (shown above, she still owns the house), or years until rent has repaid all the cash AND matched the flip profit (break even plus that number; P021 is 7.5 + 3.7 = 11.2). Neither counts the value of the house she still owns, so rentals look worse than they are.

### Test run on the 30 listings

Placeholder assumptions, NOT final: buying costs 2% of price, selling costs 8% of ARV, 6-month hold, tax plus insurance 2.5% of price a year, $250 a month utilities, cash purchase. Rental: 8% vacancy, 8% management, 10% maintenance and big-ticket reserve. Cash-on-cash uses a 75% loan at 7% over 30 years. Pending listings left out.

| Ranked by | 1st | 2nd | 3rd |
| --- | --- | --- | --- |
| Flip profit ($) | P021, $108k | P007, $89k | P029, $85k |
| Flip ROI | P023, 51% | P021, 48% | P004, 37% |
| Rental cap rate | P021, 13.4% | P004, 11.5% | P001 and P024, 10.7% |

- P005 has a $53k spread and ends at about $200 profit. This is why the spread alone is not enough.
- 6 of the 30 lose money as flips: P010, P014, P016, P018, P019, P030.
- The ROI top 3 stayed the same in all 12 cases tried (4, 6 or 9 months; repairs +20%; ARV -10%). The dollar top 3 changed.

### Starting points for defaults

| Assumption | Figure | Source |
| --- | --- | --- |
| Buy-to-resale time | 151 days average, Q3 2026 | [ATTOM](https://www.attomdata.com/news/market-trends/flipping/q3-2026-home-flipping-report/) |
| Rental vacancy, national | 7.6%, Q3 2026 | [Census via FRED](https://fred.stlouisfed.org/graph/?g=1slOZ) |
| Rental vacancy, by state | To look up | [Census tables](https://www.census.gov/housing/hvs/data/rates.html) |
| Property tax, Texas | 1.245% (owner-occupied) | [Fox 7 Austin, Census analysis](https://www.fox7austin.com/news/texas-ranks-9th-highest-us-property-tax-rates-according-new-study) |
| Closing, selling, insurance, maintenance, management | To look up | |

Published property tax rates mostly describe owner-occupied homes. Investors usually miss homestead exemptions, so their bill can be higher.

## Glossary

- **Spread:** ARV - price - repairs.
- **Flip profit:** spread - buying, holding and selling costs. Before income tax.
- **Flip ROI:** flip profit / total cash put in.
- **NOI (net operating income):** yearly rent - vacancy - running costs. Leaves out the mortgage.
- **Cap rate:** NOI / total cost of the property. Ignores financing. (Often quoted on price or market value alone; we include repairs and buying costs, so say so in the app.)
- **Cash flow:** NOI - mortgage payments.
- **Cash-on-cash:** yearly cash flow / cash Maya actually put in. Same as cap rate here if she pays all cash.
- **Break-even years:** cash put in / yearly cash flow.

## Card and settings (Arsha, Dec 30)

**Decided (Arsha):**
- The house score is the biggest thing on the card. Flip and rental sit under it, with the stronger one highlighted.
- Clicking a card opens the explanations and the averages we assumed, which Maya can change for that house.
- A Settings page holds what applies to every house: her targets, and the researched averages, each with its source.
- Repairs and other house-specific estimates are changed on the house, not in Settings.

**Proposed:**
- Show dollars and score together under the house score, e.g. "Flip $108k, 90" and "Rental $29k a year, 99".
- Label the highlighted one "Stronger option", since we decided not to tell Maya whether to flip or rent.
- Order of priority: a change on the house beats Settings, and Settings beats our researched default. Changing Settings never overwrites a change made on a house.
- Every changed value shows an "adjusted" label and a reset.
- p stays out of Settings and is explained in the app.

## Open questions

1. **House score:** settled, see [SCORING.md](SCORING.md). Still open: does the market score go on the card or in the detail view?
2. **Financing:** does Maya pay cash by default, with a mortgage as an option? (Suggested: yes.)
3. **Adjusted estimates:** do Maya's changes re-rank the list and stay saved? (Suggested: yes, with a visible "adjusted" label and a reset.)
4. **Suspicious data:** hide it, lower its rank, or show it with a "verify this" flag? (Suggested: flag it.)
5. **Pending listings:** hide by default, or show with a label? (Suggested: keep out of the top 3.)
6. **Comparison:** which numbers does Maya need side by side?
7. **Shortlist without a login:** one shared demo Maya, or a separate list per browser?
8. **AI in the product:** do we want deal summaries, and how does Maya check them against the numbers?

## Parked

Suggested to skip for the 24 hours: saved searches with alerts, admin view, live local market data.
