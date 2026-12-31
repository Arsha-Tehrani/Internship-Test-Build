# How Deal Ranker evaluates an investment

The [financial calculations](SPEC.md#math) give a project ROI for a flip and an annual cash-on-cash return for a rental. Keep those time periods separate. All examples below illustrate the model, independent of the sample listings.

## 1. Does it qualify?

Compare each eligible strategy's unrounded normal return with its own minimum. Equality qualifies. Both mode takes either qualifying strategy. In a single-strategy view only that strategy counts. Exclude strategies above the cash limit from qualification, ranking, backup credit and actionable recommendations.

A missing return is unavailable. A 7.96% rental return can display as 8.0% and still miss an 8% minimum.

## 2. How does the return score?

For finite return R, positive minimum T and positive exponent p, use the same units for R and T.

```
S = 0                                  if R <= 0
S = 100 × (1 − 0.5 ^ ((R / T) ^ p))    otherwise
```

At R = T the **base** score is 50 for any p. Choose a second anchor above the minimum and solve for the curve shape by taking logarithms twice.

```
p = ln(ln(1 − S/100) / ln(0.5)) / ln(R/T)
```

| Strategy | Default minimum (50 points) | Return for 90 points | Default p |
| --- | ---: | ---: | ---: |
| Flip | 10% | 35% | 0.9583180505978206 |
| Rental | 8% | 12% | 2.960909192485572 |

Changing a minimum moves the curve without changing p. Advanced controls require unlocking before editing p. The anchors are design choices. The separate market comparison uses a typical return in place of T (5% flip, 7.4% rental by default). It has no effect on decisions or ordering.

## 3. How resilient is the deal?

Recalculate each strategy with its combined downside inputs, including dependent costs. Individual scenarios in Analysis help identify sensitivity. Only the combined scenario enters the score.

- **Flip** increases repairs by 25%, cuts resale value by 10% and adds two holding months.
- **Rental** cuts rent by 10%, multiplies the management, maintenance and tax rates and annual insurance by 1.15, and adds 1/12 to the vacancy rate, capped at 100%.

Score both returns separately with the same T and p, then blend once.

```
adjusted = 0.80 × normal score + 0.20 × combined downside score
```

A 90 and a 40 yield 80. A qualifying return exactly at the minimum with a downside score of zero earns 40. The weights express a preference for resilience. They imply no scenario probability and leave reported normal profit and return unchanged.

## 4. Which properties come first?

Flip and Rental modes use their respective adjusted score. Both mode uses the higher eligible adjusted score H and the lower L, with L = 0 for a missing backup.

```
house score = H + k × (100 − H) × (L / 100)
```

The default backup weight k is 0.30. Scores of 80 and 60 yield 83.6. A zero backup adds nothing. With k between 0 and 1, the bonus cannot reduce H or push it above 100. Two adjusted scores of 49 yield 56.497 even if both normal returns miss their minimums.

Rank qualifying properties first, then by descending full-precision score within each group, then by listing ID for ties. Pending listings, and those with missing or impossible data, get no rank and stay out of actionable picks.

## 5. Sell or hold after renovation?

A house with missing or impossible data reports **Verify data** and gets no recommendation. Otherwise, when only one eligible strategy qualifies, recommend it. When neither qualifies, report **Below minimum** if the required returns are known, or **Needs data** for an incomplete evaluation. If both exceed the cash limit, report **Over cash limit**. When both qualify, compare annual returns on the capital the investor could free by selling.

```
realizable equity = after-repair value − selling costs
hold return       = annual net rental profit / realizable equity + appreciation
difference        = hold return − alternative annual reinvestment return
```

Use net proceeds once. Acquisition and repair costs are already incurred at this decision point. Missing inputs or nonpositive equity make this comparison unavailable.

With the default two-percentage-point tolerance, recommend **Rental** above +2 points and **Flip** below −2 points. The entire interval including both endpoints is **Both competitive**.

For example, selling at $300,000 with $22,500 in costs frees $277,500. Annual net rent of $27,750 earns 10% on that equity. Adding 3% appreciation gives 13%, three points above a 10% alternative, so Rental wins if both qualify. Appreciation, the alternative return and tolerance affect this choice alone. A higher flip score can coexist with a Rental recommendation.
