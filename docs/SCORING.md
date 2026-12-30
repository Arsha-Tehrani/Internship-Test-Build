# Scoring Model (final)

The spec to build from. How we got here is in [BRAINSTORM.md](BRAINSTORM.md). Decided by Arsha on Dec 30, 2026.

## 1. Returns

- **Flip return** = (resale value - selling costs - cash in) / cash in
- **Rental return** = (yearly rent - vacancy - operating costs) / cash in
- **Cash in** = purchase + repairs + buying costs, plus holding costs for a flip.
- Loans are left out of both.

## 2. Score each return

`S = 100 * (1 - 0.5 ^ (r ^ p))`, where `r = return / target`

- 50 means the return meets the target. A return of zero or less scores 0.
- p is fixed: **0.77** for flips, **3.7** for rentals. It never changes with the target.

## 3. House score

`House score = H + k * (100 - H) * L / 100`

H is the higher of the two scores, L the lower. A weak backup never lowers the score.

## 4. Market score

Same as step 2, but divided by the national typical instead of Maya's target: **5%** for flips, **7.4%** for rentals. Information only. Never used for ranking.

## Settings

| Setting | Default |
| --- | --- |
| Flip target | 10% |
| Rental target | 8% |
| k | 0.3 |

Maya can also change every cost estimate for a house.

## Display rules

- Rank by house score, using unrounded values. Pin the top 3. Pending listings can't be in the top 3 (proposed).
- Draw the "meets at least one target" line where **H >= 50**, not house score >= 50.
- Nothing is hidden. Houses that miss both targets sit below the line.
- Flag flips over 40% and rentals over 11%. Say which inputs to check.
- Proposed: market score goes in the detail view, one per tab, not on the card.
- Proposed: show the score as a whole number, never higher than 99.

## Assumptions to label in the app

The p values, the 5% flip typical, k, the default targets, and the 40% and 11% flag levels are judgment calls. The 7.4% is the Q3 2026 average single-family cap rate from [Arbor and Chandan](https://www.credaily.com/briefs/single-family-rental-cap-rates-hit-7-4-as-rents-pick-up/).

Flip return is for the whole project, not per year. Rental return is per year and leaves out the value of the house she still owns.

## Test cases

| Input | Expected |
| --- | --- |
| Flip return 20%, target 10% | 69.3 |
| Rental return 9%, target 8% | 65.8 |
| Those two combined, k = 0.3 | 75.4 |
| Those two combined, k = 0 | 69.3 |
| Return equal to target | 50 |
| Return of 0 or below | 0 |
| Market score for a 20% flip | 86.7 |
| Market score for a 9% rental | 76.1 |
| Raising a target, return above 0 | score always goes down |
| P015 (placeholder costs) | house score 50.7 but below the line, because H is 47.7 |
