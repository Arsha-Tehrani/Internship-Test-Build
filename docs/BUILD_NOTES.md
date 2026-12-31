# Build Notes

## Draft 3

- A walkthrough showed roughly 146.7% ROI with an adjustment still present. That observation alone cannot establish how the adjustment was entered. Separate preview and applied values so experiments stay local to one property. Reset previews inherited values and must also be applied.
- Rank by the stress-adjusted scores while retaining the original minimum-return test. Use annual opportunity cost for the sell-or-hold decision. See the [worked examples](SCORING.md).
- Keep asking price as the negotiation reference. Use assumed purchase price for buying costs, tax and cash invested. Document the geographic defaults and their limitations in [GEOGRAPHY.md](GEOGRAPHY.md).
- For a reset regression check, record the baseline under fixed Settings, apply a property edit, refresh, reset, apply and refresh again. Compare the property, Deals and saved comparisons with the baseline.

- The slider library reacted on initial touch. Require horizontal movement before changing a financial input, and test a vertical swipe over the price slider on mobile Chromium.
- A late failed save could become eligible for retry after a newer save had already been flushed. Each queued edit now carries a revision, so only the latest failure can be retried.
- Keep the active cash limit when opening the full analysis. An edit can push both options over budget. In that case the editor remains available, with no actionable rank or recommendation.

## Historical record

The following notes describe earlier builds. Their behavior, counts and test results apply only to those drafts. For current behavior see the [product specification](SPEC.md).

# Draft 2

Built from [DRAFT_2_PROMPT.md](DRAFT_2_PROMPT.md), which an outside reviewer wrote after seeing draft 1. It is about reading the app faster. No formula changed, and `data/expected-results.json` is untouched.

## Where we did not follow the prompt

Decided with Arsha before building.

| The prompt asked for | We did | Why |
| --- | --- | --- |
| A "Save and Lock" button and a draft with "Cancel" for the two curve values | A lock switch that asks before it turns off. Values save as she types, like everything else | One way of saving in the whole app. We first left unlocking out, then Arsha asked for the switch |
| "Preferred strategy" | "Stronger option" | The app compares. It doesn't tell her to flip or rent |
| "3.1 percentage points above minimum" for a 53.1% flip | 43.1 | With a 10% minimum the example in the prompt was wrong |

## Choices

- *Qualified houses rank first.* In draft 1 a house just below the line could have a better rank than one above it. Now P026, which scores 51 without qualifying, is rank 18 and not mixed in with houses that qualify.
- *12 qualify, not 17.* Five that would qualify are pending. The page says so.
- *An option over the cash limit counts for nothing*, not even as a backup in the house score. A backup she can't pay for isn't one.
- *Profit and return can only be sorted in Flip or Rental.* A flip profit is for a project and a rental profit is for a year.
- *A tap opens the preview, but the link underneath is a normal link*, so a new tab, a long press and a tap before the scripts load all go to the house page.
- *The strip on the house page shows one option at a time* and switches when she changes a value that matters to only one of them.
- *The stress test has one more empty month a year* for vacancy. The prompt gave no number. It is labelled as made up.
- *Settings has no sliders.* They stay on the house page, where trying things out is the point.
- *The two minimums are still called `flipTarget` and `rentalTarget` in the code and database*, so saved settings keep working. The two warning levels are new keys in the same stored object, so there is no migration.

## What broke, and what caught it

| What was wrong | Caught by |
| --- | --- |
| Muted text in the suggested gray had 4.48 contrast on the page background. The limit is 4.5 | Working it out before using it. We use a slightly darker one |
| The focus ring on buttons and boxes was half see-through, so it was faint | A failing focus test. The test was also too early by one frame, which is how we came to look |
| The line about the price that would qualify took three lines in the desktop table, then sat under the wrong column | Screenshots, twice |
| The other option on a top card broke in the middle of "Flip: $110k" | Screenshot |
| "Below minimum" wrapped around its icon on a phone | Screenshot |
| A closed row said "−$51,118 profit" | Screenshot. The same mistake as in draft 1, in a new place |
| The stress test showed 8.0% as below an 8% minimum. It is 7.96% | Screenshot. It now says "Just below" |
| The sources list repeated the same link for each of the five states | Screenshot |
| The note about skipped rank numbers sat above ranks 1 and 2 when the skip was further down | Screenshot |
| The lock switch had a hidden checkbox with no label | The test that every input has a label |

The browser tests that checked the old layout were rewritten for the new one. Each earlier regression still has its test, at its new place. The answers they compare with still come from the answer key, not from the app.

The three browsers can run at the same time on different ports, with 4 workers each: `PORT=3200 npx playwright test --project=iphone --workers=4 --output=test-results/iphone`. That takes under 2 minutes.

# Draft 1

## Choices

**Stack and setup**
- The generator turns on Next.js Cache Components. We turned it off. Every page shows one visitor's own data, so there is little to cache, and it keeps old pages mounted in the background, which adds complexity for no gain here.
- `@types/node` moved from 20 to 24. Vitest 5 refuses to install with 20.
- `@electric-sql/pglite` is a dev-only extra: a real Postgres that runs inside the tests, so database tests need no credentials and never touch Neon.
- Light theme only. High contrast is easier to read in a parking lot.
- Every button and text box is at least 44px tall in the shared components, so pages can't get it wrong.

**Where the spec left room**
- *Rank and the target line use different numbers.* Rank is by house score, the line is by the higher of the two scores. So a house below the line can have a better rank number than one just above it.
- *Pending houses keep their rank number*, so the pinned three are not always ranks 1, 2 and 3.
- *Setting a value back to its original counts as not changed.* It is removed, not stored.
- *Zero is a valid input, negative is not.* A negative or missing value shows "Needs data" for the side that uses it.
- *A house with one side missing* shows "Needs data" as its label unless the other side meets its target. "Misses both targets" would claim something we could not check.
- *If both scores are exactly equal*, neither is called the stronger option.
- *Slider range.* Sliders run up to about twice the original value, because a slider covering the full allowed range is too coarse on a phone. The text box accepts the full range.
- *Scores round for display.* A score of 49.6 shows as 50 but still misses the target. The label says which side of the line it is on.

**Saving**
- The whole set of changes for Settings, or for one house, is sent on each save. A reset is the same call without that key.
- Each save carries the time of the edit, and the server ignores one older than what it has. The browser also sends one save at a time per item.
- A full reset stores an empty set instead of deleting the row. The row's time is what stops a late older save from bringing the old values back.
- Every edit is also written to the browser's local storage at once, and marked when the server confirms it. This covers a refresh that beats the save, a save that failed, and other open tabs.
- Closing or leaving the page sends any waiting save at once.

**Pages**
- Filters live in the page address, so the back button and a refresh keep them.
- The Flip tab always opens first, so the page doesn't seem to favor one option.
- "Most you can pay" is rounded down, so paying the amount shown really does reach the target. It can be $1 below the answer key's rounded figure.
- The days listed hint changes at 30 and 60 days. That is our own rule of thumb and is not in the math.
- "Reset everything on this page" has an Undo instead of a confirmation box.

**Browser tests**
- `npm run test:e2e` runs the real production build and the real Neon driver, against a local Postgres that answers like Neon (`e2e/support/`). It needs no credentials or internet, and each of its 300 or so visitors would otherwise leave rows in the shared database.
- `npm run test:e2e:neon` runs the same tests on the real Neon database, on another port. Each test notes its visitor id, and the end of the run deletes the rows of those visitors only. Run it before a release, or after changing a query or the schema.
- `npm run test:e2e:live` runs the same tests on the deployed site. The live site uses Neon's production branch and local work uses the development branch.
- `bad-data.spec.ts` runs only on the stand-in. It uses two more copies of the app: one where three houses miss a value, one where the database is down. We can't break the real one to test that.
- The 300 houses in `data/samples/1` are invented and stay fixed, so a changed result means the app changed. `scripts/make_sample.py` picks the returns it wants and works back to a price, resale value and rent. The answers come from `make_expected.py`, run unchanged. For the 15 houses with a missing or negative value, which that script can't handle, the sample script blanks the side that needs it, following SPEC.md.
- The app records a browser timing mark, `app-ready`, when it starts reacting to input. The tests wait for it.

## How the work was split

One lead agent built the foundation and did the merging. Three agents then built the backend, the Deals and Settings pages, and the House and Shortlist pages, each in its own copy of the repo. A fifth agent, which wrote none of the code, tested the result and was asked to find what was wrong.

## What broke, and what caught it

### Found by the independent tester, after 197 unit tests passed

These are the ones that mattered. The math was right from the first run. Saving and typing were not.

| What was wrong | Why | Fix |
| --- | --- | --- |
| A change made right before a refresh disappeared, and the next edit could wipe it for good | The new page read the database before the last save landed | Edits are kept in the browser until the server confirms them |
| Typing "30k" in Repairs saved $30. Typing 99999999 as a price saved $999,999 | Every valid beginning was used while typing, and stayed when the rest was rejected | The value from before typing comes back |
| Two open tabs wiped out each other's Settings, and both said "Saved" | Each tab sent its own full copy | Tabs now hear about each other's edits |
| A number typed before the scripts loaded was shown but never used | Nothing read the box once the page came alive | It is picked up on load |
| After typing a large price, dragging the slider made it run away from the finger | The slider's maximum shrank during the drag | It can grow but not shrink |
| Keyboard focus hid behind the sticky header, and tab panels showed no focus mark | No scroll spacing, and the outline was turned off | Added both |
| Page Up moved the price by $10 and sent property tax to its maximum | The slider library's default jump is 10 of anything | It now moves about a tenth of the range |
| Two filters changed within about 50ms could lose one | The code read the address, which lagged behind | It reads its own latest value |
| One link was 42px wide on phones | Short word | Minimum width of 44px |
| The 40% and 11% flag limits were not labelled as judgment calls, which SCORING.md asks for | Missed when building | Added to the flags box |

### Mistakes by the building agents

| Mistake | Caught by |
| --- | --- |
| Vitest would not install next to the generated Node types | npm's dependency check. Used newer types instead of forcing it |
| A blur effect on the sticky header would have trapped the phone navigation inside the header | Reading the code before the first run |
| A check for a bad connection string could never fire, because the driver accepts any text | A failing test |
| The function that hides the connection string in error messages could itself crash on an odd password | Re-reading. Fixed and tested |
| Loading errors were caught so broadly that Next.js's own signal was logged as an error on every build | Build output |
| The home page title lost the app name | A browser script |
| The intro to Costs said every value was looked up, but utilities is our own assumption | Re-reading the page |
| "−$7,361 loss" was a double negative, and cards and house pages worded losses differently | A screenshot, then reading both diffs side by side |
| The 4th "Compare" box was marked disabled although it answered a tap | A browser script |
| Phone cards were too tall, a disabled button looked active, and labels sat a few pixels off | Screenshots |
| Two agents wrote logs to the same temporary folder, and one read the other's test results as its own | The folder path in the output. It ran everything again |

### Tests added later for mistakes that every test had missed

The nine from the independent tester got tests when they were fixed. The smaller ones, found by eye, by review or by a script, did not until we were asked why. They now have 28 browser tests and 3 unit tests (`e2e/regressions.spec.ts`, `e2e/bad-data.spec.ts`, `tests/unit/`).

To check the new tests, we put the mistakes back in a separate copy of the app. All 31 failed. In four of them another mistake got in the way of the check we cared about, so we took that one out and ran them again. They failed for the right reason.

Not covered by a test, because they are about how the work was done and not about the app: the Vitest install conflict, two agents sharing a log folder, and the test helper that got stuck.

### Mistakes in the tests

| Mistake | Caught by |
| --- | --- |
| `.env.local` held the production database, not development, so the early Neon tests ran on production. Nothing was lost, because each run deletes only its own visitors and no real visitor had used it yet | Comparing Neon branch ids before going live. Tests now refuse to start on the live database |
| The tester's first run had 139 failures, mostly from a stray space in one helper | Reading the error messages |
| Three tests could pass by luck | Running them many times |
| After the saving fix, 26 tests timed out. The helper that decides when a page is ready relied on React internals and got stuck, though the page worked | A script that checked the page itself: helper stuck 10 of 20 times, page right 20 of 20 |
| The quick-filters test crashed the page and didn't notice. It changed the address more than 100 times in 10 seconds, which Safari refuses, then kept reading dropdowns that were no longer on the page. A person can't get there, but part of the test proved nothing | One odd failure on a busy computer, looked into instead of rerun. The new version stays under the limit, fails on a crash, runs on all three devices, and still catches the original bug |
| Two full browser suites at once overloaded the computer, and six tests failed | The errors: five were timeouts, and the sixth was the row above. Run one suite at a time |
| One drag test timed out because too many browsers ran at once | The log. It then passed 90 of 90 slider runs, and the suite now uses fewer at a time |
