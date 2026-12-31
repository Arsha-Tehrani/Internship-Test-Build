# Deal Ranker

Deal Ranker helps a real estate investor choose three properties to investigate and decide whether selling or renting after renovation looks more attractive.

**Live URL:** https://internshipbuild.vercel.app

**Track:** 1, Investor Marketplace

**Video walkthrough:** https://youtu.be/o6JGDfai-T0

## The problem

Maya has ten minutes to review about 40 listings each week, often on her phone. She needs to spot promising deals quickly and see which assumptions could change the outcome.

## What I built

1. Open **Deals** and scan the qualifying picks. Switch between Both, Flip and Rental or set available cash to narrow the list.
2. Tap a property for a quick preview. Open **Overview** for profit, return, cash required and a recommendation. In **Analysis**, inspect the calculation, downside case and maximum qualifying purchase price.
3. In **Assumptions**, try a lower purchase price or higher repair budget. **Discard changes** restores applied values. **Apply changes** updates rankings and saves the adjustments. To remove saved adjustments, select **Reset property** and apply the reset.
4. Save promising properties to **Shortlist** and compare two or three. Use **Settings** to change minimum returns and shared assumptions.

## Key decisions

- **Qualification comes first.** Compare unrounded project ROI with 10% or annual rental cash-on-cash return with 8% by default. Either affordable strategy can qualify in Both mode.
- **Bad data never ranks.** A house with a missing or impossible value is tagged Verify data, with the reason, and stays out of the ranking until it is fixed.
- **Ranking rewards resilience.** Each strategy gets 80% of its normal score and 20% of its combined downside score. Both mode adds limited credit for an affordable backup.
- **Selling versus holding is a separate choice.** When both qualify, compare annual net rent on realizable equity plus appreciation with the annual return from reinvesting sale proceeds.

See the [decision log](docs/DECISION_LOG.md), [product spec and financial formulas](docs/SPEC.md), [score derivation and worked examples](docs/SCORING.md), [geographic sources and years](docs/GEOGRAPHY.md) and [build decisions and history](docs/BUILD_NOTES.md).

## Architecture

Next.js App Router and strict TypeScript share the same calculation engine across views. Tailwind and shadcn/ui provide the interface. Neon Postgres and Drizzle store the listings and per-visitor data. Zod validates writes. A visitor cookie keeps reviewers' changes separate without a login.

```
src/lib/deal/      financial calculations, input resolution, ranking and recommendations
src/lib/data/      persistence, visitor identity and validation
src/db/            schema and migrations
src/app/           pages and save API
src/components/    shared controls and page components
```

The server loads the listings and visitor changes. The browser recalculates previews locally. Only applied property changes enter the save queue. Pending writes have browser-local recovery until confirmed by the server.

## Running locally

Use Node.js 22.13 or later in the 22 line, or Node.js 24, with npm and a Neon development database. In a shell with `cp` available, run

```bash
git clone https://github.com/Arsha-Tehrani/Internship-Test-Build
cd Internship-Test-Build
npm ci
cp .env.example .env.local
```

Set the server-only `DATABASE_URL` in `.env.local` to the development connection string. Then initialize the database and open [localhost:3000](http://localhost:3000).

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

## Tests

```bash
npm run lint
npm run typecheck
npm test
npx playwright install chromium webkit
npm run build
npm run test:e2e
```

Vitest covers the calculation engine, input handling and persistence, including in-process Postgres tests. The supplied listings and synthetic samples provide repeatable cases. Playwright uses the production build with a local Neon stand-in, desktop Chromium and mobile browser profiles. Run one browser suite at a time.

For authorized integration checks, `npm run test:e2e:neon` targets the development database. Set `LIVE_DATABASE_URL` as well, so the suite can stop if both point to the live one. After deployment, `npm run test:e2e:live` targets the live URL and requires the matching `LIVE_DATABASE_URL` for cleanup. These suites write data for isolated test visitors. Keep credentials out of source control.

## Deployment

Use the existing Vercel project with the Next.js build command `npm run build`. Configure server-side `DATABASE_URL` separately for preview and production. Confirm the target schema and listings are present before releasing. Seed only a new, empty environment. Deploy through the existing connected repository workflow and verify the live URL, including a save and refresh with a fresh visitor.

Estimated hosting cost at sample scale is $0/month if eligible for the Vercel and Neon free plans and within their limits.

## AI usage

The [AI log](docs/AI_LOG.md) summarizes the tools, prompts, mistakes and verification. The [build notes](docs/BUILD_NOTES.md) record earlier iterations. Shared chats are linked in the AI log. The T3 Code history, covering Claude Code and Codex, is attached to the submission.

## Known limitations

- Clearing the visitor cookie loses access to saved changes. There is no cross-device account.
- The 30 supplied listings are a snapshot. Statewide homeowner tax and insurance estimates can differ from actual investor expenses.
- The model assumes cash purchases and excludes income tax. Flip ROI covers a project. Annual rental cash flow excludes appreciation. The hold comparison is a simplified estimate with no multiyear exit forecast.
- Browser emulation leaves physical-device behavior unverified.
