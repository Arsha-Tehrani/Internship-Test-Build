# Product Spec: Draft 2

What we are building and every rule behind it. Scoring details are in [SCORING.md](SCORING.md). If the two disagree, SCORING.md wins on scoring and this file wins on everything else. Draft 1's version of this file is in git at `b1bce12`.

## Who and why

Maya flips some houses and rents out others. About 40 listings arrive a week and she has 10 minutes to pick 3. Within 30 seconds of opening the app she should know where to look first. Every number must trace back to an assumption she can see and change. It has to work on her phone in a parking lot.

The app ranks how good each house is as a deal. It says which option is **stronger**. It does **not** tell her to flip or to rent.

## Two ideas kept apart

- **Qualified** means a return reaches her minimum. It is decided by the unrounded return alone, never by a score.
- **Score** only decides the order.

So a house can score just over 50 by coming close twice and still not qualify. The app says so where it happens.

## Screens

### 1. Deals (home, `/`)
- First line: how many available houses qualify, how many of the available ones have something to verify, how many were analyzed.
- **Both / Flip / Rental.** Always opens on Both, which is the main ranking. Flip and Rental rank by that option's own score and show only its money.
- **Top 3 cards.** Money is the biggest thing: profit, return, cash needed. Then how far above or below the minimum, flags, one line for the other option, and a small score.
  - Three or more available houses qualify: "Look at these 3 first".
  - One or two: only those are picks. The rest of the three go under "Closest to qualifying", with a dashed edge.
  - None: "No available house qualifies", then the closest three.
  - Fewer than three match the filters: only what matches.
- Pending houses can't be in the top 3 and are not in the qualifying count. They stay in the list with a "Pending" label.
- **The rest** are short rows: "More that qualify", then "Below minimum", then "Needs data". On a wide screen they are a table that sorts by price, cash and days, and in Flip or Rental also by profit and return. Sorting never moves a house from one group to another.
- A house within 10% of a price that would qualify says so: "Qualifies as a flip at $172,090, 2.2% below asking".
- **Filters:** city, price range, beds, property type and cash available, plus "clear". Nothing is hidden by default.
- Rank numbers follow the option and the cash limit. The other filters keep them.

**Cash available** is the most she can put in: price, repairs and costs together. It works per option. If a house needs $180,000 to flip and $160,000 to rent, a $170,000 limit leaves the rental in and the flip out. The flip then counts for nothing: not for qualifying, not for the score, not as a pick. Exactly enough is enough, in whole dollars.

### 2. Quick preview
- Opens over the list: a sheet from the bottom on a phone, a panel on the right on a wide screen. Flip next to rental, the flags, shortlist, "Full analysis".
- The back button, Escape, a swipe and Close all close it. Scroll, option, filters and keyboard focus stay where they were.

### 3. House detail (`/house/[id]`)
In this order:
1. Overview: address, price, facts, days listed, label, rank and a small house score.
2. Investment outlook: flip next to rental, with profit, return, minimum, cash needed and result, and one sentence on why.
3. "Verify first", when there are flags.
4. Maximum qualifying offer, for each option, next to the asking price.
5. Closed rows: stress test, flip calculation, rental calculation.
6. Your estimates: price, resale value, repairs, rent. **Each has a slider and a text box** that stay in sync. "Costs we assumed" opens to change any average for this house only.
7. Closed rows: compared with the market, how the score works, sources.

- A strip with profit, return and cash stays on screen while she changes estimates, and only then. It switches to the option a value belongs to.
- Each changed value shows "Adjusted", the original value, and a reset. There is also a "reset this house".
- Days listed is a hint about room to negotiate, never an input to the math.
- Notes to show: flip return covers the whole project, not a year. Rental return leaves out the value of the house she still owns. All profit is before income tax and before any loan.

### 4. Settings (`/settings`)
- **Investment criteria**, always open: minimum flip ROI, minimum annual rental return.
- **Financial assumptions**, closed rows: buying and selling, renovation and holding, rental expenses, taxes and insurance by state.
- **Advanced**, closed rows: warning levels, market benchmarks, scoring model, data sources and methods, restore defaults.
- One line per value: name, number box, and an info button with the explanation, default and source, or "Our assumption". No sliders.
- A changed value says so, shows its default and has a reset. "Restore all defaults" is last and has an Undo.
- **Scoring model** shows both curves on a chart, k (editable), and the two p values behind a lock.
  - The lock is a switch, on by default. Turning it off asks "Are you sure you want to change these?" and unlocks only on yes. Turning it back on never asks.
  - It locks again when she leaves the page. Changed values stay in use and say "Changed" with our default next to them.
  - Limits: 0.25 to 2 for flips, 1 to 6 for rentals. Lower and every house scores about 50. Higher and good houses tie at 100.
  - They change scores and the order of the list, never a profit, a return or what qualifies.

### 5. Shortlist (`/shortlist`) and compare (`/compare`)
- Save or remove from any card, row, preview or house page. Survives refresh and redeploy.
- A "Compare" button floats above the navigation from two saved houses on. With more than three it asks her to pick.
- Compare up to 3, as flips or as rentals: asking price, profit, return, against the minimum, cash needed, maximum qualifying offer, repairs, days listed, flags and scores. Rentals add rent and break-even years.
- The best profit, return, cash, repairs and break-even in a row is marked in words. House names stay on screen. No sideways scrolling.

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

Max offers are never below 0 and are shown rounded down, so paying the amount shown really does reach the minimum. `flipTarget` and `rentalTarget` in the code and database are the two minimums on screen. The names stayed so saved settings keep working. If cash in is 0 or less, the return is not available rather than infinite.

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
| Minimum flip ROI | 10% | Our assumption |
| Minimum annual rental return | 8% | Our assumption |
| k | 0.3 | Our assumption |
| Flip warning level | 40% | Our assumption |
| Rental warning level | 11% | Our assumption |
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

A flag never changes a return, a score, the ranking or what qualifies. Each one says what looks odd and which input to check.

| Flag | Rule |
| --- | --- |
| Unusually high flip return | over the flip warning level: check resale value and repairs |
| Unusually high rental return | over the rental warning level: check rent |
| Listing status doesn't add up | status New and listed 30 days or more |
| Small for its bedrooms | under 300 sqft per bedroom |
| Duplex with one bath | Duplex with fewer than 2 baths |

If a value the math needs is missing or invalid, show "Needs data" for that side instead of a number. A house with neither side available goes to the bottom, unranked.

Settings points out when a warning level is under the minimum, because then almost every house that qualifies gets the flag. It never changes the number for her.

## Stress test

What each option would make if things went worse. The normal calculation runs again with worse inputs, so costs that depend on them move too. The percentages are made up for "what if", not forecasts, and nothing is saved.

| Flip | Rental |
| --- | --- |
| Repairs cost 25% more | Rent is 10% lower |
| Sells for 10% less | Management, maintenance, tax and insurance are 15% higher |
| Takes 2 months longer | One more empty month a year |
| All of these at once | All of these at once |

## Out of scope

Login, admin page, alerts, live market data, city-level averages, loan calculator, AI-written summaries, risk scores.

## Future improvements

- **Dismiss a house**, with a way to get it back. Needs a decision on whether a dismissed house returns when its price drops.
- **Review later**, a second list apart from the shortlist.
- **Old listings.** Mark or remove houses that are no longer for sale. Needs a live feed first, or the app would be guessing.
