# Brainstorm: Track 1, Investor Marketplace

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

## Stack (all proposed)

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

- **Flip and rental profit use different units.** Flip is one-time, rental is per year. Label both clearly and never add or rank them against each other. Rank by Flip first, with a switch to Rental.
- **Profit, margin and ROI are different.** Profit is dollars. Margin is profit / sale price. ROI is profit / cash put in. The ranking changes depending on which we use.
- **Nearby listings can't set local rates.** 30 invented listings across 7 cities, with no sale history, no sold prices and no before/after condition. Use sourced state or national defaults that Maya can change.
- **Days listed is not time to sell.** It is how long this unrepaired house has sat so far. Use it as a "room to negotiate" hint, not as a holding-time input. A long wait can also mean a hidden problem.
- **Don't bake in a discount.** Show the most Maya can pay and still hit her target profit, next to the asking price.
- **Many homes for sale does not mean high rental vacancy.** Use the Census rental vacancy rate.
- **Missing rental costs:** property tax, insurance, property management, and the mortgage if there is one.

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

## Open questions

1. **Ranking metric for flips:** profit in dollars, or ROI? (Suggested: ROI with a minimum profit, and dollars shown large on the card.)
2. **Financing:** does Maya pay cash by default, with a mortgage as an option? (Suggested: yes.)
3. **Adjusted estimates:** do Maya's changes re-rank the list and stay saved? (Suggested: yes, with a visible "adjusted" label and a reset.)
4. **Suspicious data:** hide it, lower its rank, or show it with a "verify this" flag? (Suggested: flag it.)
5. **Pending listings:** hide by default, or show with a label? (Suggested: keep out of the top 3.)
6. **Comparison:** which numbers does Maya need side by side?
7. **Shortlist without a login:** one shared demo Maya, or a separate list per browser?
8. **AI in the product:** do we want deal summaries, and how does Maya check them against the numbers?

## Parked

Suggested to skip for the 24 hours: saved searches with alerts, admin view, live local market data.
