# Deal Ranker

Ranks houses by how good a deal they are, so an investor who both flips and rents knows where to look first.

**Live URL:** https://internshipbuild.vercel.app
**Track:** 1, Investor Marketplace
**Video walkthrough:**

## The problem

Maya flips some houses and rents out others. About 40 listings arrive a week and she has 10 minutes to pick 3. She needs to know where to look first within 30 seconds, often on her phone, and she needs to trust the numbers.

## What I built

1. **Deals** (`/`): how many houses qualify, then the 3 to look at first, then the rest in short rows. Switch between Both, Flip and Rental. Filter by city, price, beds, type and the cash she has.
2. **Quick preview**: tap a house to see flip next to rental and what to verify, without losing her place in the list.
3. **House** (`/house/P021`): both options side by side, the highest price that still qualifies, a stress test, and the math line by line. Every estimate has a slider and a text box.
4. **Settings** (`/settings`): her minimum returns first. Every average we use is one tap away, with its source or "Our assumption".
5. **Shortlist** and **Compare** (`/shortlist`, `/compare`): saved houses, up to 3 side by side.

Start on Deals, tap the first house, open the full analysis, and move the repairs slider.

The app ranks deals and says which option is stronger. It does not tell her to flip or to rent.

## Key decisions

See the [scoring model](docs/SCORING.md), the [product spec](docs/SPEC.md) and the [build notes](docs/BUILD_NOTES.md).

1. **One score, two ways to earn it.** The house score is the better of flip and rental, plus some credit for a backup plan. A weak backup never lowers it.
2. **Qualifying and ranking are separate.** A house qualifies when a return reaches her minimum. The score only decides the order, so two near misses never pass for a good deal.
3. **Money first, score small.** Profit, return and cash needed lead everywhere. The score is there to explain the order.
4. **A change on a house beats Settings, and Settings beats our default.** Only changed values are stored, so a reset falls back correctly.

## Architecture

- **Next.js** (App Router) and strict **TypeScript**, with **Tailwind** and **shadcn/ui**
- **Neon Postgres** with **Drizzle**, and **Zod** checks on every write
- **Vercel** for hosting

```
src/lib/deal/      the math: plain TypeScript, no React, database or network
src/lib/data/      reading and saving, visitor cookie, input checks
src/db/            tables, migrations, seed
src/app/           pages and the save API
src/components/    app/ is shared, then one folder per page
```

The server loads the 30 houses and the visitor's own changes once. After that all the math runs in the browser, so results are instant. Changes save about half a second after the last edit, and are kept in the browser until the server confirms them.

**Cost:** meant to fit the free plans of Vercel and Neon at this scale. Check the current limits before relying on that.

## Running locally

You need Node 22 or newer and a Neon Postgres database.

```bash
git clone https://github.com/Arsha-Tehrani/Internship-Test-Build
cd Internship-Test-Build
npm install
cp .env.example .env.local   # then fill in DATABASE_URL
npm run db:migrate
npm run db:seed              # safe to run again, never touches visitor data
npm run dev
```

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection string. Server only. |

## Formulas

```
buying costs   = price x buying rate
holding costs  = months x (price x tax rate / 12 + insurance / 12 + utilities)
selling costs  = resale value x selling rate

flip cash in   = price + repairs + buying costs + holding costs
flip profit    = resale value - selling costs - flip cash in
flip return    = flip profit / flip cash in

rental cash in = price + repairs + buying costs
rental profit  = yearly rent - vacancy - management - maintenance - tax - insurance
rental return  = rental profit / rental cash in

score          = 100 x (1 - 0.5 ^ ((return / minimum) ^ p))    p = 0.77 flip, 3.7 rental
house score    = high + k x (100 - high) x low / 100
```

A return of zero or less scores 0. A house qualifies when either unrounded return reaches its minimum. The market score is the same formula with a national typical instead of the minimum, and never affects the ranking.

## Assumptions

| Setting | Default | Basis |
| --- | --- | --- |
| Buying costs | 1.5% of price | [About 1% before lender fees](https://themortgagereports.com/137639/closing-costs-by-state), rounded up |
| Selling costs | 7.5% of resale value | [5.46% commission](https://listwithclever.com/research/how-much-does-it-cost-to-sell-a-house/) plus [1.81% closing costs](https://www.bankrate.com/mortgages/closing-costs-for-sellers), rounded up |
| Holding time | 5 months | [151 days on average](https://www.attomdata.com/news/market-trends/flipping/q3-2026-home-flipping-report/) |
| Utilities while holding | $250 a month | Our assumption |
| Vacancy | 7.6% of rent | [National rate, Q3 2026](https://fred.stlouisfed.org/graph/?g=1slOZ) |
| Management | 8.5% of collected rent | [8.49% average](https://www.baselane.com/resources/property-management-fee-statistics) |
| Maintenance | 12% of rent | [About 11.4% in a 2026 study](https://www.landlordstudio.com/blog/rental-property-maintenance-costs-by-state), rounded up |
| Minimum flip ROI, minimum annual rental return | 10%, 8% | Our assumption |
| k, how much a backup plan matters | 0.3 | Our assumption |
| Warning levels, flip and rental | 40%, 11% | Our assumption |
| Typical flip return | 5% | Our assumption |
| Typical rental return | 7.4% | [Average cap rate, Q3 2026](https://www.credaily.com/briefs/single-family-rental-cap-rates-hit-7-4-as-rents-pick-up/) |

| State | [Property tax](https://www.redfin.com/blog/?p=106028) | [Insurance a year](https://www.insurance.com/home-and-renters-insurance/states-where-home-insurance-got-cheaper/) |
| --- | --- | --- |
| TX | 1.40% | $4,582 |
| GA | 0.79% | $2,301 |
| TN | 0.49% | $3,198 |
| IN | 0.76% | $2,869 |
| MO | 0.89% | [$3,783](https://www.insurance.com/home-and-renters-insurance/home-insurance-unaffordable-states/) |

The p values and the stress test percentages are also judgment calls. The p values are locked in Settings, and unlocking them asks first.

## Tests

```bash
npm run lint
npm run typecheck
npm test                     # math, saving and database tests
npx playwright install chromium webkit
npm run build && npm run test:e2e   # about 2 minutes
npm run test:e2e:neon        # the same, on the development database in .env.local
npm run test:e2e:live        # the same, on the deployed site
```

- **Math:** all 30 listings match `data/expected-results.json`, which separate Python code produced (`scripts/make_expected.py`).
- **Samples:** 300 invented houses in `data/samples/1`: great, good, average, weak, losing, suspicious and broken ones. Every number is checked against the same Python answer key, and the pages are tested with all of them loaded. A sample is made once and kept. `python scripts/make_sample.py 2` adds a new one, and the tests then run on both. They never go into the real database.
- **Database:** run on a real Postgres inside the test process. No credentials needed.
- **Browser:** run against a production build on desktop Chrome, iPhone (WebKit) and Android (Chromium), with a local stand-in for Neon, so it needs no credentials and leaves nothing behind.
- **Browser, on Neon:** the same tests on the real development database. At the end it deletes what its own test visitors saved, and nothing else. Run it before a release. It refuses to start if `DATABASE_URL` is the live site's database.
- **Browser, live:** the same tests on the deployed site, with the same cleanup. Needs `LIVE_DATABASE_URL`. Run it after a deploy.
- **Regressions:** `e2e/regressions.spec.ts` covers mistakes that once got past every test. Each one was checked by putting the mistake back and watching the test fail.

## AI usage

To be added: the AI log and the exported AI history.

## Known limitations

- **No login.** Each browser gets a random id in a cookie. Clearing cookies loses the changes, and they don't follow her to another device.
- **Not tested on a real phone.** The iPhone tests use Playwright's WebKit, which is close to Safari but not the same.
- **Tax and insurance are for ordinary homeowners.** Investors usually miss homestead tax breaks, and empty houses under repair often cost more to insure. Figures are per state, not per city, and tax is applied to the purchase price.
- **No loans or income tax.** All profit is before both.
- **An unknown house** shows a clear message, but the server answers 200 instead of 404.
- **The 30 listings are sample data.** There is no live feed.
