# Deal Ranker product specification

Maya reviews about 40 listings a week. She has ten minutes to narrow them to three, often on her phone. The first screen should tell her within 30 seconds where to start, how much cash she needs and which estimates deserve a closer look.

## Finding a property

**Deals** (`/`) opens in Both mode. Flip and Rental let Maya evaluate one strategy at a time. The [scoring model](SCORING.md) separates minimum returns, stress-adjusted ranking and the decision to sell or hold.

- Count qualified listings against available listings in the current selection. Pending listings are separate. Verification flags can overlap these categories.
- Show up to three available qualifying picks. If fewer qualify, label the closest alternatives separately. State when none qualify. Exclude pending and unscorable listings from picks.
- Explain "Pending" wherever a pending listing appears. It usually means the seller has accepted an offer and the sale has not closed. The data gives no reason or closing date, so the app says so and names the listing source to check with.
- Show remaining listings once, grouped by qualification, pending status and missing data. Sorting stays within groups. Profit and return sorts require a single strategy because a project and a year cover different periods.
- Filter by city, price range, bedrooms, property type and available cash. A $170,000 limit allows a $160,000 rental but excludes a $180,000 flip on the same property. Compare required cash in whole dollars including repairs and applicable costs. An exact match fits.
- Open a quick preview to check both strategies and warnings. The list URL carries filters, mode and sorting for the return trip.

**Shortlist** (`/shortlist`) saves properties for this visitor. **Compare** (`/compare`) puts two or three saved properties side by side. Choose a subset if more than three are saved. Compare project profit and ROI separately from monthly cash flow and annual return.

## Property detail and editing

On `/house/[id]`, **Overview** summarizes listing facts, recommendation, required cash, returns, warnings and maximum purchase prices. **Analysis** explains costs, downside scenarios, scores, the sell-or-hold decision and market comparisons. **Assumptions** groups the editable estimates and costs.

1. **Original listing** comes from the supplied data. Asking price remains the advertised price. Assumed purchase price starts at asking and drives all price-dependent calculations. Measure the difference against asking, using a percentage only for positive asking prices.
2. **Applied values** combine listing data, defaults, visitor Settings and property overrides. Deals, Shortlist and Compare use these values.
3. **Unsaved changes** preview results for this property across tabs. Clearing a field while typing does not mean zero. Validate the complete draft before applying it. Leaving with changes pending calls for a choice to apply, discard or continue editing. Browser refresh can use a native leave warning.

**Discard changes** restores the applied values. A field reset previews removal of just that override. **Reset property** previews removal of all property overrides, retaining Settings and shortlist membership. **Apply changes** commits the draft together, recalculates dependent views and queues persistence. A failed write needs retry before the server copy is current.

## Appearance

- Light by default. A button in the header turns on dark mode, and this browser remembers it.
- Tabs, sections, pop-ups and the strategy switch change over about 200 ms. Nothing moves when the device asks for reduced motion.

## Settings and inheritance

- Listing estimates inherit the supplied asking price, after-repair value, repairs and monthly rent. Other editable costs inherit visitor Settings over model defaults. An explicit property override wins for its field.
- For tax and insurance, resolve a recognized state name or code, then a state in the address if its ZIP code agrees. A city name alone is insufficient. Use the property override, then an applicable visitor state setting, then the state estimate. Missing estimates require input. See [geographic coverage and sources](GEOGRAPHY.md) for Redfin effective rates (2024) and Insurance.com annual premiums (2026).
- Settings (`/settings`) controls minimums, costs, recommendation assumptions, scoring curves, backup weight, warnings and market benchmarks. The curve lock protects the exponents from accidental edits. Restoring Settings defaults leaves property overrides and shortlist entries intact.
- A random visitor ID in an HTTP-only cookie identifies saved changes. The server takes identity from the cookie. A reset can retain an empty timestamped record so an older save cannot reinstate cleared values.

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

Here `price` means assumed purchase price, `resaleValue` means after-repair value and `insurance` is annual. Monthly rental cash flow is annual rental profit divided by 12. No financing or income tax is modeled. A nonpositive cash denominator makes the return unavailable.

The maximum qualifying purchase price solves the normal return equation at the strategy minimum. Buying costs and property tax move with the proposed price. Round a feasible result down to whole dollars and compare with the original asking price. Report when no positive price works. This boundary addresses return alone, so check available cash separately.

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
| Expected annual appreciation | 3% | Modeling assumption, may be negative |
| Annual reinvestment return | 10% | Modeling assumption |
| Decision tolerance | 2 percentage points | Modeling assumption |

The [score derivation and stress scenarios](SCORING.md) describe the remaining model choices. Statewide homeowner figures can differ materially from investor taxes or vacant-property insurance. Verify assessments, quotes, repairs, rent and resale comparables before acting.

## "Verify" flags

A flag never changes a return, a score, the ranking or what qualifies. Each one says what looks odd and which input to check.

| Flag | Rule |
| --- | --- |
| Unusually high flip return | over the flip warning level: check resale value and repairs |
| Unusually high rental return | over the rental warning level: check rent |
| Listing status doesn't add up | status New and listed 30 days or more |
| Small for its bedrooms | under 300 sqft per bedroom |
| Duplex with one bath | Duplex with fewer than 2 baths |

If a value the math needs is missing or invalid, show "Needs data" for that side instead of a number.

A house with missing or impossible data gets a **Verify data** tag that says what is wrong. It has no rank or house score, does not count as qualifying and cannot be a top pick, in any view. This covers:

- An asking price, resale value, repair cost or rent that is missing, negative or outside the range the app accepts. A listed rent of $0 counts as missing.
- A missing or unknown state, a missing or malformed ZIP code, or a state that the ZIP code contradicts.
- A blank address or city, or impossible property facts such as 0 square feet or a build year in the future.

Entering the missing value on the house clears the tag. For a location problem, that means entering both the property tax and the insurance. Property facts can only be corrected at the source. A value that is only unusual, such as a very high return, stays a warning and does not change the rank.

Settings points out when a warning level is under the minimum, because then almost every house that qualifies gets the flag. It never changes the number for her.
