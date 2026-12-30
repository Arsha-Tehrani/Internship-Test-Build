# Deal Ranker — Draft Two

We have completed the first functional draft of the application.
We are now transitioning into draft two, which focuses primarily
on product design, mobile usability, decision-making speed,
information hierarchy, and selected analytical improvements.

Read this entire specification before implementing changes.

First inspect the existing codebase, original project requirements,
database schema, mathematical formulas, scoring methodology,
and current application architecture.

Understand what already exists before changing it. Reuse existing
functionality wherever appropriate.

Create a structured implementation plan and then execute it.
Do not stop after planning. Work through implementation, testing,
and verification.

Preserve the original project requirements throughout.

------------------------------------------------------------
1. PRODUCT PHILOSOPHY
------------------------------------------------------------

The intended user is a busy real estate investor who receives
approximately 30–100 property listings and has only a minute
or two between meetings to review them on their phone.

The application's primary purpose is to eliminate the time spent
evaluating uninteresting properties and identify the three most
worthwhile opportunities to investigate.

The user should quickly understand:

- Is anything worth investigating today?
- Which three properties deserve attention?
- Which investment strategy is preferable?
- What is the estimated financial upside?
- How much capital is required?
- What should be verified before proceeding?

The application should follow progressive disclosure.

Level 1: Give the user the answer.
Level 2: Explain why.
Level 3: Allow the user to inspect and challenge the assumptions.

Preserve analytical depth while substantially reducing the amount
of information displayed simultaneously.

Do not remove useful calculations, data sources, explanations,
or transparency features solely to simplify the interface.
Relocate secondary information behind appropriate interactions.

------------------------------------------------------------
2. PRESERVE EXISTING FUNCTIONALITY
------------------------------------------------------------

Preserve the following unless a change is explicitly requested:

- Existing property dataset and listing ingestion.
- Existing PostgreSQL/Neon persistence.
- Existing Vercel deployment compatibility.
- Existing Node.js and TypeScript architecture.
- Existing flip profitability calculations.
- Existing rental profitability calculations.
- Existing cost assumptions and supporting sources.
- Existing property-specific overrides.
- Existing distinction between global and property assumptions.
- Existing scoring formulas and aggregation methodology.
- Existing shortlist functionality.
- Existing automatic recalculation.
- Existing persistent settings.
- Public access without authentication.
- Persistence across server restarts.

Do not silently replace financial formulas or invent new financial
assumptions.

If an existing calculation appears incorrect, investigate it,
document the issue, and distinguish mathematical corrections from
intentional product changes.

Do not fabricate listing data, comparable sales, market statistics,
or external sources.

Avoid unnecessary dependencies and infrastructure changes.

------------------------------------------------------------
3. VISUAL DESIGN SYSTEM
------------------------------------------------------------

Completely reconsider the current visual presentation.

The desired aesthetic is a modern, professional financial analysis
application with the scanning efficiency of a stock watchlist.

Use a restrained, intentional design system.

Suggested palette:

Primary text:          #10213A
Secondary text:        #64748B
Application background:#F7F8FA
Cards and surfaces:    #FFFFFF
Primary action:        #315EFB
Positive financial:    #087A55
Positive background:   #E8F7EF
Warning:               #985500
Warning background:    #FFF4DC
Negative financial:    #C73535
Borders:               #E5E9EF

These colors are a starting point. Adjust as necessary to
maintain visual cohesion and accessible contrast.

Color semantics:

- Blue for interactive elements, selection and navigation.
- Green for qualification and positive performance.
- Amber for warnings and verification.
- Red for actual losses, serious issues and destructive actions.
- Neutral gray for ordinary below-target outcomes.

Avoid treating every below-target property as a severe negative.

Typography:

- Use Geist, Inter, or an equivalent clean sans-serif font.
- Use tabular numerals for financial values.
- Maintain readable mobile typography.
- Prioritize financial figures through size, weight and placement.
- Use consistent alignment for monetary values.
- Avoid oversized headings and excessively large scores.

Design guidelines:

- Reduce unnecessary borders.
- Reduce excessive card nesting.
- Reduce redundant background containers.
- Remove the large dark teal background surrounding the top three.
- Maintain consistent spacing and visual rhythm.
- Avoid excessive pills, badges, gradients and decorative icons.
- Avoid generic dashboard templates.
- Avoid unnecessary animations.
- Use subtle transitions where they improve interaction feedback.
- Ensure the design feels polished and intentional.
- Maintain a consistent bottom navigation on mobile.
- Consider iPhone Safari safe areas and browser controls.
- Ensure fixed navigation never obscures content.

Use proper design tokens and reusable components rather than
scattered one-off styling.

------------------------------------------------------------
4. QUALIFICATION AND RANKING
------------------------------------------------------------

A return target represents a minimum acceptable return.

Rename terminology where appropriate:

Your targets → Investment criteria
Flip target → Minimum flip ROI
Rental target → Minimum annual rental return
Meets target → Qualified
Misses both targets → Below minimum

Separate qualification from ranking.

Qualification must be determined directly from the financial
returns before score rounding or aggregation.

For the default Both strategy:

flipQualified = flipROI >= minimumFlipROI

rentalQualified = annualRentalReturn >= minimumRentalReturn

qualified = flipQualified OR rentalQualified

For Flip mode, only flip qualification matters.

For Rental mode, only rental qualification matters.

Qualification must never be inferred from the aggregate house score.

A property with a house score of 50 can theoretically fail both
underlying strategy requirements. The interface must communicate
this without contradiction.

Preserve the existing house scoring and aggregation methodology
for ranking eligible properties in Both mode.

Use the relevant strategy score for strategy-specific rankings.

Apply active hard filters before selecting recommendations.

The original project requires identifying the top three properties.
Preserve that requirement while distinguishing qualified deals
from below-minimum alternatives.

Behavior:

- Three or more qualify:
  Show the three highest-ranked qualifying properties.

- Two qualify:
  Show two qualified recommendations and one clearly separated
  below-minimum alternative.

- One qualifies:
  Show one qualified recommendation and two clearly separated
  below-minimum alternatives.

- Zero qualify:
  Display a clear no-qualifying-deals state and provide the three
  strongest below-minimum alternatives.

- Fewer than three properties survive active hard filters:
  Show only the remaining properties. Never violate hard filters
  to fill recommendation slots.

Use the existing relevant scoring methodology to order alternatives
unless the original specification requires a different approach.

Never imply that below-minimum alternatives are qualified.

Never duplicate properties between the featured section and the
remaining listings.

Keep sorting deterministic in the event of ties.

------------------------------------------------------------
5. HOMEPAGE / DEALS SCREEN
------------------------------------------------------------

Redesign the main page around rapid mobile decision-making.

SECTION A — DAILY OVERVIEW

Provide a compact header containing:

- Today's deals or equivalent appropriate heading.
- Date or dataset date when genuinely available.
- Number of properties analyzed.
- Number of qualifying properties.
- Number of properties requiring verification.

Do not imply data was received today unless supported by the
dataset.

Keep the summary compact. Avoid large statistical dashboard cards
that consume most of the initial viewport.

Provide an immediately accessible strategy selector:

[ Both ] [ Flip ] [ Rental ]

Provide a compact filter control with an indicator when filters
are active.

Changing strategy should immediately update relevant rankings,
qualification labels, displayed financial metrics and counts.

SECTION B — TOP THREE

Use compact, visually distinguished cards for the featured
opportunities.

Each featured property should communicate:

- Rank.
- Address and location.
- Asking price.
- Preferred or displayed investment strategy.
- Estimated profit.
- Projected return.
- Required cash.
- Qualification status.
- Number of verification flags, when applicable.
- A one-tap shortlist action.

Use the financial metrics as the primary visual information.

Example layout concept:

#1  1238 Ash Dr                         Bookmark
Atlanta, GA · $134,000

Flip · 2 verification flags

Est. profit       Flip ROI       Cash needed
$82,140           53.1%          $154,660

3.1 percentage points above minimum

The exact layout is flexible.

Do not allow the aggregate house score or strategy score to
dominate the property's financial information.

The score may remain visible as a compact secondary element.

Remove unnecessary horizontal score bars from listing cards
if they make the presentation harder to scan.

Show alternative strategy information through the quick preview
or property details rather than packing every available metric
into the initial card.

Do not use horizontally scrolling carousels that conceal the
other recommendations.

Optimize the top-three section so the user can review all three
with minimal scrolling.

SECTION C — REMAINING LISTINGS

Replace the current collection of large property cards with
compact, structured listing rows.

Each row should contain the minimum information necessary to
decide whether to investigate further.

Potential contents:

- Rank.
- Property address.
- City and state.
- Asking price.
- Preferred strategy.
- Estimated profit or annual rental profit.
- Return.
- Compact qualification or verification indicator.
- Bookmark action.

Prioritize the most important information and avoid cramming
every field into each mobile row.

Use consistent column positioning and two-line rows where useful.

Aim for approximately five to seven ordinary property rows visible
simultaneously on a typical phone screen when viewing that section.

Avoid horizontal scrolling on mobile.

On desktop, consider a more conventional sortable table with
additional columns.

Maintain clear separation between qualified properties and
below-minimum properties.

------------------------------------------------------------
6. PROPERTY QUICK PREVIEW
------------------------------------------------------------

Introduce a quick property preview to allow the user to inspect
a property without losing their position in the list.

Consider a mobile bottom sheet and a desktop drawer or equivalent
responsive interaction.

The quick preview should contain:

- Address and asking price.
- Essential property characteristics.
- Flip versus rental financial comparison.
- Estimated profit.
- Return versus minimum.
- Required cash.
- Important verification flags.
- Shortlist action.
- A clear View Full Analysis action.

The preview should be easy to dismiss.

Preserve scroll position, selected strategy and active filters
when returning to the listing page.

Avoid forcing unnecessary navigation through multiple layers.

Provide a direct path to full analysis where appropriate.

Support keyboard navigation, focus management and accessible
dismissal.

------------------------------------------------------------
7. PROPERTY DETAILS
------------------------------------------------------------

Redesign the full property analysis screen.

Remove the oversized aggregate house score from the primary
visual position.

Organize the page in the following order:

A. Property overview

- Address.
- Location.
- Asking price.
- Bedrooms.
- Bathrooms.
- Square footage.
- Property type.
- Year built.
- Days listed.
- Shortlist action.

B. Investment outlook

Provide an immediately readable comparison between Flip and Rental.

Include:

- Estimated profit.
- Return.
- Minimum required return.
- Cash required.
- Qualification.
- Preferred strategy.

Clearly distinguish total project flip returns from annual
rental returns.

C. Verification flags

Provide concise, specific warnings.

Examples:

Unusually high projected return
Verify resale value and renovation costs.

Listing status inconsistency
Marked new despite 87 days on market.

Avoid lengthy generic disclaimers.

Make supporting explanations available on demand.

D. Maximum allowable offer

Implement the functionality described later in this specification.

E. Stress testing

Implement the functionality described later in this specification.

F. Expandable analytical sections

- Flip calculation breakdown.
- Rental calculation breakdown.
- Property-specific assumptions.
- Market benchmark comparison.
- Scoring methodology.
- Supporting sources.

Preserve the ability to edit individual financial assumptions.

Preserve the existing sticky financial summary when adjusting
assumptions, but prioritize:

- Estimated profit.
- Return.
- Cash required.

Adapt the sticky summary to the strategy being examined.

Ensure that sticky elements do not consume excessive mobile space.

------------------------------------------------------------
8. SETTINGS REDESIGN
------------------------------------------------------------

The current settings page contains too much simultaneous
information and requires excessive scrolling.

Reorganize settings into compact categories.

Suggested hierarchy:

INVESTMENT CRITERIA

- Minimum flip ROI.
- Minimum annual rental return.
- Preferred strategy, if appropriate.

FINANCIAL ASSUMPTIONS

- Buying and selling costs.
- Renovation and holding costs.
- Rental expenses.
- Taxes and insurance.

ADVANCED

- Warning thresholds.
- Market benchmarks.
- Scoring model.
- Data sources and methodology.
- Restore defaults.

Use expandable sections, subpages, or an equivalent mobile-friendly
navigation structure.

Avoid displaying every setting, description, slider, source,
and explanation simultaneously.

The initial settings page should fit approximately within one
typical mobile screen where practical.

For ordinary financial settings:

- Use compact rows.
- Display the current value clearly.
- Provide direct numerical entry.
- Use an appropriate numerical keyboard on mobile.
- Retain clear units.
- Provide an information icon for secondary explanations.
- Display defaults and sources on demand.
- Allow individual settings to be restored.
- Clearly distinguish customized values from defaults.

Remove most sliders from ordinary financial assumptions.

Retain sliders where they provide meaningful exploratory
functionality.

Remove redundant educational explanations from the primary
interface, including unnecessary examples of basic percentage
calculations.

Preserve the underlying explanations and sources in accessible
secondary views.

Clearly communicate that property-specific assumptions override
global assumptions.

Retain automatic saving with appropriate save, loading, error
and retry feedback.

Avoid making destructive reset actions the most prominent
element on the page.

------------------------------------------------------------
9. ADVANCED SCORING MODEL
------------------------------------------------------------

Do not remove the existing mathematical scoring parameters.

Move them out of ordinary settings into:

Advanced → Scoring Model

Rename existing fixed values appropriately.

For example:

Flip score curve → Flip sensitivity
Rental score curve → Rental sensitivity

Preserve existing default values, including 0.77 and 3.7 where
currently applicable.

These parameters should be visible but locked by default.

Allow advanced users to deliberately unlock them through a
GitHub-style protected editing interaction.

Locked state:

- Display parameter names and values.
- Display a lock icon.
- Allow users to inspect the methodology.
- Provide an Unlock Advanced Parameters action.

On unlock, display a concise confirmation explaining that changing
these parameters may alter rankings while leaving underlying
financial projections and qualification requirements unchanged.

Unlocked state:

- Allow numerical input.
- Allow exploratory sliders where appropriate.
- Display current and default values.
- Provide restore-default actions.
- Allow previewing ranking changes.
- Provide an explicit Save and Lock action.
- Provide cancellation without persisting draft changes.

Automatically relock after saving or leaving the editing session.

Persist customized values.

Clearly indicate when a custom model is active.

Validate mathematically appropriate parameter ranges based on
the actual existing formulas.

Never allow invalid, undefined, infinite or mathematically
inconsistent scoring behavior.

Keep the following permanently fixed:

- Qualification anchor of 50 for individual strategy scores.
- Existing score scale and maximum of 99.
- Underlying financial calculation formulas.
- Mathematical safeguards.

Do not introduce additional customizable parameters that are
not supported by the existing model without justification.

INTERACTIVE SCORING VISUALIZATION

Provide a compact interactive graph illustrating how returns
translate into scores.

X-axis:
Return relative to minimum required return.

Y-axis:
Strategy score from 0 to 99.

Include:

- Flip scoring curve.
- Rental scoring curve.
- Minimum return reference.
- Score 50 reference.
- Clear legend.
- Accessible underlying values.

The graph must use the actual scoring functions.

Update the visualization when advanced parameters are adjusted.

Where practical, preview the real impact of changes:

- Number of properties whose rank changed.
- Number entering or leaving the top three.
- Confirmation that qualification remains unchanged.

Avoid creating a second independent implementation of the
scoring mathematics solely for visualization.

------------------------------------------------------------
10. OPTIONAL MAXIMUM CAPITAL FILTER
------------------------------------------------------------

Introduce maximum available cash as an optional listing filter.

Do not make it a required investment criterion.

Do not place it prominently in initial onboarding or require
the user to maintain a permanent capital assumption.

Available investment capital can change frequently.

The filter should:

- Be disabled by default.
- Accept a maximum dollar amount.
- Be easy to clear.
- Clearly indicate when active.
- Use the existing calculated total required cash.
- Never confuse purchase price with required investment capital.

Apply the filter at the strategy level.

Example:

A property requires $180,000 to flip and $160,000 to rent.

If the maximum capital filter is $170,000, the rental strategy
may remain eligible while the flip strategy is excluded.

In Both mode, evaluate qualification and ranking using only
eligible strategies.

Do not recommend a strategy that exceeds the available capital.

Provide an appropriate empty state when no properties remain.

Treat maximum capital as a temporary filter unless the existing
filter architecture provides an intentional alternative.

------------------------------------------------------------
11. CONFIGURABLE WARNING THRESHOLDS
------------------------------------------------------------

Preserve the existing verification and data consistency warnings.

Introduce a compact Warning Thresholds section under Advanced
Settings.

Allow customization of existing configurable high-return
warning limits, including the current flip and rental warning
thresholds.

Preserve existing defaults, such as 40% flip and 11% rental
where currently applicable.

Clearly distinguish:

Minimum return:
Determines whether a strategy qualifies.

Warning threshold:
Determines when an unusually high projected return should
receive additional verification.

Changing a warning threshold must not change financial
calculations, qualification or ranking.

If a warning threshold is below the corresponding minimum return,
provide a subtle explanatory notice that qualifying properties
will generally trigger that warning.

Do not automatically modify the user's chosen values.

Retain independent data consistency warnings, such as listing
status discrepancies.

Do not implement a complex risk tolerance system, predictive risk
model, confidence model, or unsupported market anomaly detection
in this iteration.

------------------------------------------------------------
12. AUTOMATIC STRESS TESTING
------------------------------------------------------------

Introduce a compact stress-testing section inside full property
details.

Keep it collapsed by default or otherwise visually secondary.

Calculate realistic what-if scenarios using the existing
financial calculation engine.

Suggested flip scenarios:

- Current assumptions.
- Renovation costs increase by 25%.
- Resale value decreases by 10%.
- Holding period increases by two months, if supported.
- Combined adverse scenario.

Suggested rental scenarios:

- Current assumptions.
- Monthly rent decreases by 10%.
- Operating expenses increase by 15%.
- Increased vacancy, if supported.
- Combined adverse scenario.

Only implement scenarios supported by actual model inputs.

Clearly label scenario percentages as hypothetical stress
assumptions rather than forecasts or probabilities.

For each scenario, show:

- Estimated profit.
- Projected return.
- Difference from base case.
- Whether the strategy still qualifies.

Where useful, generate one concise observation.

Example:

A 25% increase in repairs would bring this property below
your minimum flip return.

Recalculate all dependent financial variables correctly.

Do not simply subtract a fixed amount from the final profit
when other dependent purchasing, selling, holding or operating
costs also change.

Stress tests must never mutate the user's saved assumptions
or underlying listing data.

Avoid adding clutter to the homepage.

------------------------------------------------------------
13. MAXIMUM ALLOWABLE OFFER
------------------------------------------------------------

Implement a calculation that determines the maximum purchase
price at which the property would still satisfy the user's
minimum required return.

Calculate separately for flip and rental strategies where
mathematically supported.

Use the existing financial model and preserve all applicable
dependencies.

Account for purchase-price-dependent costs, taxes, closing
expenses, and other inputs.

Use a verified algebraic solution where available or a robust
numerical solver where appropriate.

Validate the mathematical assumptions of any numerical method,
including monotonicity and valid bounds.

Handle edge cases safely, including:

- No feasible positive offer.
- Undefined financial returns.
- Zero or invalid denominators.
- Missing financial inputs.
- Already-qualified properties.
- Offers above asking price.
- Non-finite inputs.
- Rounding near the qualification boundary.

Display:

- Asking price.
- Maximum qualifying offer.
- Required discount, if applicable.
- Percentage reduction, if applicable.

Example:

Asking price: $189,000
Maximum qualifying offer: $185,500
Required reduction: $3,500 (1.85%)

The maximum allowable offer is a mathematical result under
the current assumptions. Do not present it as a recommendation
to pay more than asking price.

Place the full calculation in property details.

For below-minimum properties on the main listing screen, consider
a single compact line when it is genuinely useful.

Example:

Qualifies at $185,500 · 1.85% below asking

Avoid adding a large new component to every listing.

------------------------------------------------------------
14. SHORTLIST AND COMPARISON
------------------------------------------------------------

Preserve the existing shortlist and its persistence.

Improve accessibility and the comparison workflow.

Allow users to shortlist properties directly from:

- Featured recommendation cards.
- Compact listing rows.
- Quick previews.
- Full property details.

When two or more properties are selected for comparison,
provide an immediately accessible action.

Example:

Compare 3 properties

Use a sticky or floating comparison action that does not
obstruct navigation.

Maintain the existing maximum of three compared properties
unless the original specification requires otherwise.

Provide a dedicated comparison experience.

Include:

- Sticky property identifiers.
- Asking price.
- Estimated profit.
- Projected return.
- Cash required.
- Qualification versus minimum.
- Renovation costs.
- Rental performance.
- Days listed.
- Verification flags.
- Maximum allowable offer.

Allow switching between flip and rental comparisons.

Highlight the strongest value in relevant financial rows
without implying that every numerically larger value is better.

For example, higher profit may be preferable while lower cash
requirements may be preferable.

Preserve accurate units and distinguish annual rental returns
from whole-project flip returns.

Optimize the comparison for mobile without sacrificing desktop
usability.

Avoid requiring the user to scroll through the entire shortlist
to locate the comparison table.

------------------------------------------------------------
15. FEATURES EXPLICITLY DEFERRED
------------------------------------------------------------

Do not implement the following in draft two:

- Dismiss property.
- Review later.
- Swipe-to-dismiss.
- Automatic stale listing deletion.
- Listing expiration policies.
- Permanent rejection history.
- Complex risk scoring.
- Predictive fraud detection.
- Additional third-party data integrations.
- Authentication.
- AI-generated recommendations.

Document dismissal, review-later functionality and stale data
management in a short future improvements section for later
consideration.

Do not expand the current scope unnecessarily.

------------------------------------------------------------
16. ENGINEERING REQUIREMENTS
------------------------------------------------------------

Maintain clean, modular, production-quality TypeScript.

Separate financial calculations, ranking logic, qualification,
filtering, formatting and UI responsibilities appropriately.

Create reusable components where appropriate.

Avoid duplicated financial and scoring logic.

Maintain a single source of truth for calculated financial
values.

Ensure all relevant views recalculate consistently after:

- Changing investment minimums.
- Changing financial assumptions.
- Editing a property-specific override.
- Switching investment strategies.
- Applying capital filters.
- Changing advanced scoring parameters.
- Changing warning thresholds.

Preserve the existing persistence architecture.

If database migrations are required, make them additive and
backward compatible where possible.

Do not erase existing data.

Maintain environment variable security.

Do not expose database credentials in browser code.

Maintain responsive layouts at minimum around:

- 375px mobile.
- 390px mobile.
- 430px mobile.
- 768px tablet.
- 1280px desktop.
- 1440px desktop.

Avoid unintended horizontal overflow.

Ensure appropriate touch target sizes, keyboard support,
accessible labels, visible focus indicators and sufficient
color contrast.

Avoid relying exclusively on color to communicate important
financial or qualification information.

------------------------------------------------------------
17. TESTING AND VERIFICATION
------------------------------------------------------------

Implement or extend automated tests covering the following.

FINANCIAL REGRESSION

- Existing financial calculations remain consistent with
  draft one unless a documented correction was necessary.
- Changing scoring parameters does not change financial returns.
- Stress scenarios correctly recalculate dependent variables.
- Stress scenarios do not mutate saved assumptions.

QUALIFICATION

- Both strategies qualify.
- Only flip qualifies.
- Only rental qualifies.
- Neither qualifies.
- Return exactly equals minimum.
- Return immediately below minimum.
- Qualification remains independent from aggregate score.
- Qualification uses unrounded financial values.

RECOMMENDATIONS

- More than three qualifying properties.
- Exactly three qualifying properties.
- Two qualifying properties.
- One qualifying property.
- No qualifying properties.
- Fewer than three available properties.
- Stable ordering for tied scores.
- No duplicate listings.

FILTERS

- Maximum available cash disabled.
- Maximum cash exactly equals required cash.
- One strategy exceeds capital while the other remains eligible.
- Both strategies exceed capital.
- Combined strategy and capital filtering.
- Clearing filters restores expected results.

ADVANCED SETTINGS

- Scoring parameters are locked by default.
- Unlock confirmation works.
- Cancel discards unsaved model changes.
- Save persists changes and relocks the controls.
- Restore defaults reproduces the original model.
- Invalid model parameters are rejected.
- Warning threshold changes do not modify rankings.

MAXIMUM ALLOWABLE OFFER

- Verify calculated maximum prices by passing them back
  through the existing financial model.
- Confirm that the returned price meets the minimum.
- Confirm that a meaningfully higher price fails when the
  model is monotonic and a finite boundary exists.
- Test invalid and infeasible cases.
- Verify conservative monetary rounding.

PERSISTENCE

- Settings survive reloads.
- Shortlisted properties survive reloads.
- Property overrides survive reloads.
- Customized advanced settings survive reloads.
- Existing persisted data remains intact.
- Server restart persistence is preserved.

VISUAL AND INTERACTION TESTING

Use browser testing and screenshots where available.

Inspect actual rendered layouts rather than relying exclusively
on source code review.

Test:

- Homepage.
- Top three recommendations.
- Remaining listings.
- Quick preview.
- Property analysis.
- Settings.
- Advanced model controls.
- Comparison.
- Empty states.
- Error states.
- Mobile numerical input.
- Navigation and scroll restoration.

Run the project's relevant build, lint, type-check and test
commands.

Fix issues discovered during testing.

------------------------------------------------------------
18. DRAFT TWO USABILITY ACCEPTANCE CRITERIA
------------------------------------------------------------

Evaluate the redesigned application against the original target
user and the following usability goals.

A first-time user should ideally be able to:

- Determine how many properties qualify within 3 seconds.
- Identify the best qualifying opportunity within 5 seconds.
- Identify estimated profit and required capital within 10 seconds.
- Identify the primary verification concern within 15 seconds.
- Shortlist two properties within 20 seconds.
- Compare two properties within 30 seconds.
- Change an investment minimum within 15 seconds.
- Determine whether anything warrants further investigation
  within 60 seconds.

Treat these as usability targets.

Do not claim actual human completion times unless they have
been measured through real usability testing.

Evaluate whether the application's interaction count,
information placement and navigation support these objectives.

------------------------------------------------------------
19. COMPLETION REPORT
------------------------------------------------------------

After implementation, provide:

1. Summary of major changes.
2. Explanation of the redesigned information hierarchy.
3. List of financial or mathematical changes.
4. Confirmation of preserved functionality.
5. Database migrations, if any.
6. Test results and build results.
7. Screenshots of major mobile and desktop views where available.
8. Known limitations.
9. Deferred features.
10. Instructions for testing draft two locally and through
    the existing deployment workflow.

Do not deploy to production or modify external production
infrastructure as part of this implementation unless separately
authorized.

Complete the implementation and verification rather than
returning only recommendations or an implementation plan.