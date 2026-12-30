# Product Spec: Draft 1

What we are building and every rule behind it. Scoring details are in [SCORING.md](SCORING.md). If the two disagree, SCORING.md wins on scoring and this file wins on everything else.

## Who and why

Maya flips some houses and rents out others. About 40 listings arrive a week and she has 10 minutes to pick 3. Within 30 seconds of opening the app she should know where to look first. Every number must trace back to an assumption she can see and change. It has to work on her phone in a parking lot.

The app ranks how good each house is as a deal. It does **not** tell her to flip or to rent.

## Screens

### 1. Deals (home, `/`)
- One ranked list by house score. No separate flip and rental rankings.
- **Top 3 pinned** and impossible to miss. Pending listings can't be in the top 3; they stay in the list, ranked, with a "Pending" label.
- A line in the list: "Meets at least one of your targets" above, the rest below. Decided by the **higher** of the two scores being 50 or more, never by the house score.
- Nothing is hidden by default. Filters: city, price range, beds, property type, plus "clear".
- Filters keep the overall rank number of each house. While filters are on, the pinned area shows the best 3 that match and says so.
- If no available house meets a target, say so plainly above the top 3.

**Card, in order of size:**
1. House score, the biggest thing on the card
2. Flip: dollars and score, e.g. "Flip $110k, 91"
3. Rental: dollars per year and score, e.g. "Rental $26k/yr, 95"
4. The stronger of the two is highlighted and labelled "Stronger option"
5. Address, city, price, beds, baths, sqft, days listed
6. One label: Works both ways / Flip only / Rental only / Misses both targets
7. "Verify" and "Adjusted" badges when they apply, and a shortlist button

The highlight must not rely on color alone. If both scores are 0, highlight neither.

### 2. House detail (`/house/[id]`)
- Top: house score, label, and one plain sentence saying why.
- **Flip tab:** resale value down to profit, one line per cost, then return, score, market score, most she can pay.
- **Rental tab:** yearly rent down to yearly profit, one line per cost, then return, score, market score, break-even years, years of rent to equal the flip profit, most she can pay.
- **Every estimate has a slider and a text box** that stay in sync. Results update as she moves them.
- Per-house estimates: purchase price, resale value, repairs, rent.
- **Every average from Settings can also be changed for this house only**, including holding time, under "Costs we assumed".
- Each changed value shows "Adjusted", the original value, and a reset. There is also a "reset this house".
- Days listed appears as a hint about room to negotiate, never as an input to the math.
- Notes to show: flip return covers the whole project, not a year. Rental return leaves out the value of the house she still owns. All profit is before income tax and before any loan.

### 3. Settings (`/settings`)
- Targets (flip, rental) and k, called "How much a backup plan matters".
- The researched averages, each with its source link, or "Our assumption" where there is no source.
- Tax and insurance are per state.
- National typicals, used only for the market score.
- p values are shown and explained but can't be changed.
- Each value has a reset, plus "reset everything on this page".

### 4. Shortlist and compare (`/shortlist`)
- Save or remove from any card or detail page. Survives refresh and redeploy.
- Compare up to 3 saved houses: house score, flip profit, return and score, rental profit, return and score, cash needed for each, break-even years, repairs, days listed, flags.
- Desktop: columns. Phone: readable without sideways page scrolling.

## Which value wins

**A change on the house beats Settings. Settings beats our default.** Changing Settings never overwrites a change made on a house. Store only the values Maya changed, so a reset is a delete.

## No login

Each browser gets its own data through a random id in an httpOnly cookie. The server reads the id only from the cookie, never from the request body or URL. This keeps reviewers from overwriting each other. Clearing cookies loses the data; list that as a known limitation.

## Math

Percentages are stored as fractions. Never round before the display step.

```
buyingCosts   = price * buyingRate
holdingCosts  = holdingMonths * (price * taxRate / 12 + insurance / 12 + monthlyUtilities)
sellingCosts  = resaleValue * sellingRate

flipCashIn    = price + repairs + buyingCosts + holdingCosts
flipProfit    = resaleValue - sellingCosts - flipCashIn
flipReturn    = flipProfit / flipCashIn

rentalCashIn  = price + repairs + buyingCosts
grossRent     = monthlyRent * 12
vacancy       = grossRent * vacancyRate
management    = (grossRent - vacancy) * managementRate
maintenance   = grossRent * maintenanceRate
rentalProfit  = grossRent - vacancy - management - maintenance - price * taxRate - insurance
rentalReturn  = rentalProfit / rentalCashIn

breakEvenYears   = rentalCashIn / rentalProfit      (none if rentalProfit <= 0)
yearsToEqualFlip = flipProfit / rentalProfit        (none if either is <= 0)

maxOfferFlip   = ((resaleValue - sellingCosts) / (1 + flipTarget) - repairs
                  - holdingMonths * (insurance / 12 + monthlyUtilities))
                 / (1 + buyingRate + holdingMonths * taxRate / 12)
maxOfferRental = (rentalProfit + price * taxRate - rentalTarget * repairs)
                 / (taxRate + rentalTarget * (1 + buyingRate))
```

Max offers are never below 0. If cash in is 0 or less, the return is not available rather than infinite.

`data/expected-results.json` is the answer key for all 30 listings with the defaults below. It was made by separate code (`scripts/make_expected.py`).

## Defaults

| Setting | Default | Basis |
| --- | --- | --- |
| Buying costs | 1.5% of price | Assumption. [LodeStar data](https://themortgagereports.com/137639/closing-costs-by-state) averages about 1% before lender fees; rounded up for inspection and extras |
| Selling costs | 7.5% of resale value | [5.46% average commission](https://listwithclever.com/research/how-much-does-it-cost-to-sell-a-house/) plus [1.81% average seller closing costs](https://www.bankrate.com/mortgages/closing-costs-for-sellers), rounded up |
| Holding time | 5 months | [151 days average, Q3 2026](https://www.attomdata.com/news/market-trends/flipping/q3-2026-home-flipping-report/) |
| Utilities while holding | $250 a month | Our assumption |
| Vacancy | 7.6% of rent | [National rate, Q3 2026](https://fred.stlouisfed.org/graph/?g=1slOZ) |
| Management | 8.5% of collected rent | [8.49% average](https://www.baselane.com/resources/property-management-fee-statistics) |
| Maintenance | 12% of rent | [About 11.4% of rent in a 2026 landlord study](https://www.landlordstudio.com/blog/rental-property-maintenance-costs-by-state) ($2,495 of $21,898), rounded up |
| Flip target | 10% | Our assumption |
| Rental target | 8% | Our assumption |
| k | 0.3 | Our assumption |
| Flip typical (market score only) | 5% | Our assumption |
| Rental typical (market score only) | 7.4% | [Average cap rate, Q3 2026](https://www.credaily.com/briefs/single-family-rental-cap-rates-hit-7-4-as-rents-pick-up/) |

| State | [Property tax rate](https://www.redfin.com/blog/?p=106028) | [Insurance per year](https://www.insurance.com/home-and-renters-insurance/states-where-home-insurance-got-cheaper/) |
| --- | --- | --- |
| TX | 1.40% | $4,582 |
| GA | 0.79% | $2,301 |
| TN | 0.49% | $3,198 |
| IN | 0.76% | $2,869 |
| MO | 0.89% | [$3,783](https://www.insurance.com/home-and-renters-insurance/home-insurance-unaffordable-states/) |

Known weak spots, to say in the app or README: tax and insurance figures are for ordinary homeowners. Investors usually miss homestead tax breaks, and empty houses under repair often cost more to insure. Tax is applied to the purchase price. City or county figures are a later improvement.

## "Verify" flags

A flag never changes the score. Each one says what looks odd and which input to check.

| Flag | Rule |
| --- | --- |
| Flip looks too good | flip return over 40%: check resale value and repairs |
| Rental looks too good | rental return over 11%: check rent |
| Stale "New" status | status New and listed 30 days or more |
| Small for its bedrooms | under 300 sqft per bedroom |
| Duplex with one bath | Duplex with fewer than 2 baths |

If a value the math needs is missing or invalid, show "Needs data" for that side instead of a number. A house with neither side available goes to the bottom, unranked.

## Out of scope for draft 1

Login, admin page, alerts, live market data, city-level averages, loan calculator, AI-written summaries.
