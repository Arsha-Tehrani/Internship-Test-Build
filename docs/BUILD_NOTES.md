# Build Notes: Draft 1

Choices made while building, what broke, and what caught it.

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
- Closing or leaving the page sends any waiting save at once.

## What broke, and what caught it

| What | Caught by | Fix |
| --- | --- | --- |
| Vitest would not install next to the generated Node types | npm's dependency check | Used the Node 24 types instead of forcing the install |
| A blur effect on the sticky header would have trapped the phone navigation bar inside the header instead of at the bottom of the screen | Reading the code before the first run | Removed the blur |
