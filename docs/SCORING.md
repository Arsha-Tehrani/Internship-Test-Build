# Scoring Model (final)

The spec to build from. How we got here is in [BRAINSTORM.md](BRAINSTORM.md). Decided by Arsha on Dec 30, 2026.

Draft 2 changed the words and the order, not the formulas: "target" is now "minimum", and qualifying is decided by the return itself.

## 1. Returns

- **Flip return** = (resale value - selling costs - cash in) / cash in
- **Rental return** = (yearly rent - vacancy - operating costs) / cash in
- **Cash in** = purchase + repairs + buying costs, plus holding costs for a flip.
- Loans are left out of both.

## 2. Score each return

`S = 100 * (1 - 0.5 ^ (r ^ p))`, where `r = return / minimum`

- 50 means the return equals the minimum. A return of zero or less scores 0.
- p is **0.77** for flips and **3.7** for rentals. They never change with the minimum. Settings keeps them locked, and Maya can unlock and change them (0.25 to 2, and 1 to 6).

## 3. House score

`House score = H + k * (100 - H) * L / 100`

H is the higher of the two scores, L the lower. A weak backup never lowers the score.

## 4. Qualified

`qualified = flip return >= flip minimum OR rental return >= rental minimum`

Uses unrounded returns. Never read from a score. In the Flip or Rental view only that option counts, and an option over the cash limit doesn't count at all.

## 5. Market score

Same as step 2, but divided by the national typical instead of Maya's minimum: **5%** for flips, **7.4%** for rentals. Information only. Never used for ranking.

## Settings

| Setting | Default |
| --- | --- |
| Minimum flip ROI | 10% |
| Minimum annual rental return | 8% |
| k | 0.3 |
| p, flip and rental (locked) | 0.77, 3.7 |

Maya can also change every cost estimate for a house.

## Display rules

- Rank houses that qualify first, then by score, using unrounded values. Equal scores go by id. Pending listings can't be in the top 3.
- Both ranks by house score. Flip and Rental rank by that option's score.
- Nothing is hidden. Houses that qualify neither way sit under "Below minimum".
- Flag returns over the warning levels, 40% and 11% by default. Say which inputs to check.
- Money comes first and the score is a small detail. Market score is only on the house page.
- Show the score as a whole number, never higher than 99.

## Assumptions to label in the app

The p values, the 5% flip typical, k, the default minimums, and the 40% and 11% warning levels are judgment calls. The 7.4% is the Q3 2026 average single-family cap rate from [Arbor and Chandan](https://www.credaily.com/briefs/single-family-rental-cap-rates-hit-7-4-as-rents-pick-up/).

Flip return is for the whole project, not per year. Rental return is per year and leaves out the value of the house she still owns.

## Test cases

| Input | Expected |
| --- | --- |
| Flip return 20%, minimum 10% | 69.3 |
| Rental return 9%, minimum 8% | 65.8 |
| Those two combined, k = 0.3 | 75.4 |
| Those two combined, k = 0 | 69.3 |
| Return equal to minimum | 50 |
| Return of 0 or below | 0 |
| Market score for a 20% flip | 86.7 |
| Market score for a 9% rental | 76.1 |
| Raising a minimum, return above 0 | score always goes down |
| P026 with the defaults in SPEC.md | house score 50.6 but not qualified, because neither return reaches its minimum |
