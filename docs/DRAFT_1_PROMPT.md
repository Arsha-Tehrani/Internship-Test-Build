# Draft 1 Build Prompt

Copy everything below the line into the coding CLI, opened at the root of this repo.

---

You are the lead engineer building draft 1 of a real estate deal-ranking web app. Take it from this repo, which has only docs and data, to a tested app on a branch ready to deploy. This is a 24-hour challenge due tonight at 9:50 PM Eastern, so prefer simple, readable code over cleverness.

## Read first, in this order
1. `docs/SPEC.md`: screens, math, defaults, rules
2. `docs/SCORING.md`: the locked scoring model
3. `data/properties.json` and `data/expected-results.json`: 30 listings and the answer key

`docs/BRAINSTORM.md` and `docs/IDEA_HISTORY.md` are background and contain ideas we later dropped. When they conflict with SPEC or SCORING, ignore them. Do not edit `docs/IDEA_HISTORY.md` or `docs/TIME_LOG.md`.

Do not change the formulas, defaults or display rules. If something is ambiguous, pick the simplest reading, carry on, and note it in `docs/BUILD_NOTES.md`. Stop and ask me only if you are missing a credential or two locked rules contradict each other.

## Stack
Next.js (App Router) with TypeScript in strict mode, Tailwind, shadcn/ui, Neon Postgres with Drizzle, Zod for validation, Vitest, Playwright. Host: Vercel. Use npm. Install current stable versions and check the installed version's own docs instead of relying on memory. Don't add other major libraries without a reason written in `docs/BUILD_NOTES.md`.

## Setup facts
- `DATABASE_URL` is in `.env.local` and points to a Neon **development** branch. Never print it, commit it or send it to the browser. Commit a `.env.example` with names only. If it is missing, finish everything that doesn't need it, then ask.
- The repo isn't empty, so the Next.js generator may refuse to run in place. Generate in a temporary folder and move the files in. Keep `README.md`, `docs/`, `data/` and `scripts/`.
- Work on a branch called `draft-1`. Don't push to `main`.

## Phase 1: foundation (you, alone, no subagents)
Everything else depends on this, so finish and commit it before splitting the work.

1. Scaffold the app, linting, Vitest, Playwright and shadcn/ui.
2. `src/lib/deal/`: pure TypeScript with no React, database or network imports.
   - `types.ts`: Listing, Assumptions, Overrides, DealResult and so on
   - `defaults.ts`: every default from SPEC with label, unit, min, max, step, source name and source URL
   - `resolve.ts`: merges default, Settings and house changes, and reports where each value came from
   - `calculate.ts`, `score.ts`, `flags.ts`, `rank.ts`
3. Tests for that folder:
   - All 30 listings match `data/expected-results.json` within $0.01 for money, 0.000001 for returns and 0.001 for scores, plus the same ranking order
   - Every test case in SCORING.md
   - Raising a target never raises a score
   - A weaker backup never lowers the house score
   - Paying `maxOfferFlip` or `maxOfferRental` gives exactly the target return
   - House beats Settings beats default, and a reset falls back correctly
   - Zero, negative and missing inputs never show NaN or Infinity
   - Never edit the answer key or its script to make a test pass. If they disagree, find out which side is wrong and tell me.
4. Drizzle schema and first migration:
   - `listings`: the seed fields
   - `visitor_settings`: visitor id (primary key), changed values as JSONB, updated at
   - `listing_overrides`: visitor id + listing id (primary key), changed values as JSONB, updated at
   - `shortlist_items`: visitor id + listing id (primary key), created at
5. `src/lib/data/contract.ts`: the typed functions the UI will call to read and save, plus a temporary in-memory version so UI work can start without the backend.
6. App shell: navigation, layout, color and type tokens, and shared pieces (score display, money and percent formatting, slider with text box, badges).

Run lint, typecheck, tests and a production build. Commit.

## Phase 2: three subagents in parallel
Use one git worktree and branch per subagent, all starting from the phase 1 commit. If you can't run subagents, do these in order A, B, C. Give each one SPEC, SCORING, its section below and its file ownership. Each installs its own packages, uses its own port, and commits only its own files. If one needs a change to a shared file, including anything in `src/lib/deal/`, it reports that to you instead of editing it.

**A. Backend** (`feat/backend`). Owns `src/db/`, `src/lib/data/`, `src/app/api/` or server actions, and the seed script.
- Real version of the contract, using Neon and Drizzle
- Anonymous visitor cookie: random UUID, httpOnly, sameSite lax, secure in production. Read the id only from the cookie.
- Zod checks on every write: known keys only, sensible ranges, listing must exist
- Seed script that is safe to run twice and never touches visitor data
- Tests: saved data can be read back, two visitors can't see each other's data, reset deletes the change, bad input is rejected

**B. Deals and Settings** (`feat/deals-settings`). Owns the `/` and `/settings` pages and their components.
- Ranked list, pinned top 3, target line, filters, cards, Settings page, exactly as in SPEC

**C. Detail, shortlist and compare** (`feat/detail-compare`). Owns `/house/[id]` and `/shortlist` and their components.
- Flip and Rental tabs, cost breakdowns, sliders with text boxes, house-level changes, flags, compare

**UI rules for B and C**
- Build every screen for 390px and 1440px together. No sideways page scrolling from 360px up.
- The house score is the biggest thing on a card. One clear visual idea, calm colors, no decoration that competes with the numbers.
- Touch targets at least 44px, visible keyboard focus, real labels on inputs, no meaning carried by color alone.
- Include loading, empty and error states.
- Results update instantly in the browser using `src/lib/deal/`. Save about half a second after the last change, show "Saved" or "Couldn't save, retry", and never let an older save overwrite a newer one.
- Use plain words. No unexplained jargon: "return" gets a one-line explanation wherever it first appears.

## Phase 3: merge (you)
1. Merge A, then B, then C into `draft-1`. Read each diff before merging, and run lint, typecheck and tests after each.
2. Swap the in-memory version for the real backend and delete it.
3. Run the migration and seed on the development database.

## Phase 4: independent check (one new subagent)
Start a fresh subagent that wrote none of the code. Give it SPEC and SCORING, and ask it to find what is wrong, not to confirm that things work. It writes Playwright tests against a **production build**, in three projects: desktop Chrome, an iPhone (WebKit) and an Android phone (Chromium). Each test uses a new browser context, so it gets its own visitor. Cover:
- The top 3 with defaults are P021, P023, P004, in that order
- P026 has a house score just over 50 but sits **below** the line, because neither score reaches 50
- Pending listings never appear in the top 3
- Each filter, and clearing them
- Changing a target in Settings changes the scores, and survives a refresh
- Changing repairs and holding time on one house changes only that house, and survives a refresh and a later Settings change
- Slider and text box stay in sync, and every reset works
- Add to the shortlist, refresh, compare 3, remove
- Every visible button and link on every page does something
- No console errors, failed requests or sideways scrolling on any page

Fix what it finds at the cause. Don't weaken, skip or delete a test to get a pass.

## Phase 5: hand over
1. Take screenshots of every page at 390px and 1440px, look at them yourself, and fix what looks wrong.
2. Rewrite `README.md` from `docs/templates/README_TEMPLATE.md`: setup commands, environment variable names, formulas, assumptions with sources, tests, known limitations. Leave the live URL and video blank.
3. Write `docs/BUILD_NOTES.md`: choices you made, what broke and how it was found, and every mistake an agent made that a test or review caught. Be specific and honest, because I will use it for my AI log. Don't fill in the decision log or AI log for me.
4. Push `draft-1` and open a pull request. Don't merge it and don't deploy.

## Done means
- Lint, typecheck, Vitest, Playwright and the production build all pass, and you ran them yourself
- All 30 listings match the answer key
- Saved changes survive a refresh and a server restart
- No secrets in the repo or its history
- No placeholder screens, dead buttons or fake data

Finish with a short report: what works, what doesn't, the test results as they actually came out, and the exact steps I need to take to deploy on Vercel.
