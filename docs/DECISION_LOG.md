# Decision Log

## The user and the problem, in my own words

Maya has ten minutes to narrow about 40 weekly listings to three, often on her phone. She needs to see which properties she can afford, what she could earn and which estimates to check before calling.

## Five decisions I made

1. **Rank each house once.** Options: separate "flip" and "rental" rankings, or one list. Separate flip and rental lists would make Maya reconcile two rankings. "Both" mode gives her one list and shows both outcomes, since a flip earns a one-time profit and rent brings in money each month.
2. **Check minimum returns before sorting by score.** Options: sort by score alone, or check the minimums first. In the first draft, a house that missed both targets could outrank one that qualified. Now the score orders qualifying deals, and a weak week can have no picks.
3. **Preview property edits before saving.** Options: save every edit automatically, or preview and apply. With automatic saving, a trial offer could change the whole list. Maya can try a lower offer, check the result and apply or discard the whole change without disturbing other rankings while she types.
4. **Use a visitor cookie instead of a login.** Options: accounts, or an anonymous ID. A random ID keeps each reviewer's shortlist and edits separate in Postgres. That removes sign-up time, but clearing the cookie loses access to the saved work.
5. **Host Next.js on Vercel and separate Neon development and production branches.** Options: one shared database, or a branch for each. Sharing one database would let routine tests write to the live site. Routine browser tests use a local database, and the Neon suite stops if its database matches the configured live one. Also, the shortlist survives app redeploys.

## Assumptions

The model assumes cash purchases. If Maya borrows, the cash filter and returns need to account for the down payment, loan fees and interest. Statewide tax and insurance estimates are starting points she can replace with local figures.

## What I cut

Dismissal, a Review later list and automatic listing expiry stayed out of the 24-hour build. With 30 fixed listings, checking the math and making comparisons readable on a phone mattered more than managing next week's inbox.

## What broke

A screenshot showed an 8.0% rental return failing an 8% minimum. The actual return was 7.96%. The comparison still uses full precision, and the display now says "Just below" when rounding hides the difference.

## Hosting and cost

Vercel and Neon Postgres are estimated at $0/month for the sample if both free plans apply. With 1,000 simultaneous visitors, the first likely bottleneck is database demand from loading individual settings and saving edits. That estimate is untested.

## If I had one more week

1. **Flag stale listings** so Maya can check availability before spending time on a deal.
2. **Add Review later** so she can return to properties waiting on a repair estimate or rent check.
3. **Add reversible dismissal** so she can clear rejected deals once she has a separate place for undecided ones.
4. Implement loan calculations.
5. Implement an Admin page.
6. Implement a search alert using the foundations for the filter system.
