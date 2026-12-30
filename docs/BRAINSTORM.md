# Brainstorm: Track 1, Investor Marketplace

Working notes, not the decision log. Settled choices get moved to the decision log later.

Status labels: **Decided** (agreed), **Proposed** (suggested, not agreed yet), **Open** (needs an answer).

## The problem

Maya flips some houses and rents out others. About 40 listings arrive each week, and she has 10 minutes to pick the 3 worth a closer look. Her spreadsheet is slow and buries the good deals.

**The test for every feature:** does it help Maya pick her 3, faster or with more confidence? If not, cut it.

## Must-haves from the brief

- [ ] See the listings and narrow them down fast
- [ ] Open a listing and understand in under a minute if it is a good deal, and why
- [ ] Shortlist that survives a refresh and a redeploy
- [ ] At least two return measures, with visible assumptions and tests
- [ ] Deployed URL with no login wall (or a demo account)
- [ ] Usable mobile layout
- [ ] README, decision log, AI log, full AI history, 3 to 5 minute video

## Workflow

- **Decided:** Track 1.
- **Decided:** Brainstorm in chat, do most of the coding in T3 Code.
- **Decided:** Support both desktop and mobile, with a way to preview mobile.
- **Decided:** Automated tests click through the whole interface at phone size.
- **Proposed:** One responsive app. Build each screen for desktop and mobile together, not desktop first and converted later.
- **Proposed:** Build the database schema, deal math and app shell in one thread, then split the screens across threads.
- **Proposed:** Deploy a bare version in the first hour, so it can be checked on a real phone from the start.
- **Reminder:** Save the AI history from every thread and subagent as we go.

## Stack (all proposed)

| Piece | Pick | Why |
| --- | --- | --- |
| App | Next.js + TypeScript | Frontend and backend in one repo |
| UI | Tailwind + shadcn/ui | Fast responsive layouts |
| Database | Neon Postgres + Drizzle | Shortlist survives refreshes and redeploys |
| Hosting | Vercel | Free for personal projects |
| Math tests | Vitest | Quick checks on the formulas |
| Interface tests | Playwright | Same tests at desktop, iPhone and Android sizes |

Playwright imitates a phone and is not a real one, so finish with a pass by hand on a real phone.

## What we noticed in the seed data

30 listings, no blank fields. "Spread" here means ARV minus price minus repairs, before any other costs.

- 8 listings pass the 70% rule (price at or below 70% of ARV, minus repairs): P004, P011, P017, P021, P022, P023, P024, P029. P022 is already pending.
- P010 and P014 have a negative spread, so they lose money as flips.
- 5 listings are pending: P009, P012, P022, P025, P028.
- 5 listings are marked "New" after 46 to 87 days: P008, P015, P021, P023, P029.
- P029 is a 4-bed duplex in 872 sq ft. P007 has 5 beds and 1 bath in 1,299 sq ft.
- P021 has the largest spread and the highest rent yield (about 21% a year on price plus repairs, before expenses). It may be a great deal or a bad estimate.

## Open questions

1. **Ranking:** one combined top 3, or a switch between Flip and Rental? (Leaning: switch.)
2. **Assumptions:** what defaults do we use for closing, holding and selling costs, vacancy, rental expenses and financing? Which can Maya change?
3. **Suspicious data:** hide it, lower its rank, or show it with a "verify this" flag?
4. **Pending listings:** hide by default, or show with a label?
5. **Comparison:** which numbers does Maya need side by side?
6. **Shortlist without a login:** one shared demo Maya, or a separate list per browser?
7. **AI in the product:** do we want deal summaries, and how does Maya check them against the numbers?

## Ideas

Arsha's plan and new ideas go here.

## Parked

Suggested to skip for the 24 hours: saved searches with alerts, admin view.
