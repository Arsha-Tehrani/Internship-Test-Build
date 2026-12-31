# Property tax and insurance

All 30 supplied properties have structured state codes. Texas accounts for 14, Georgia 7, Missouri 5, Tennessee 2 and Indiana 2. The existing Settings defaults for those states match both public tables. The offline lookup in [geography.ts](../src/lib/deal/geography.ts) reads those five from [defaults.ts](../src/lib/deal/defaults.ts) and adds the other 45 states and Washington, DC. All 51 jurisdictions support property adjustments. Statewide Settings adjustments remain available for the five supplied states.

## Sources and units

- [Redfin's effective property tax table](https://www.redfin.com/blog/property-taxes-by-state/) reports 2024 tax rates from the Tax Foundation. The lookup stores percentages as fractions. It uses the property's assumed purchase price in place of the example median sale prices in the article.
- [Insurance.com's 2026 annual premium column](https://www.insurance.com/home-and-renters-insurance/states-where-home-insurance-got-cheaper/) covers all 51 jurisdictions. Its example policy has $300,000 dwelling coverage, $300,000 liability coverage, a $1,000 deductible and a 2% hurricane deductible where applicable. The [second table used for Missouri](https://www.insurance.com/home-and-renters-insurance/home-insurance-unaffordable-states/) agrees at $3,783 per year.

These statewide estimates do not account for local assessments, exemptions, flood risk or specialized landlord and renovation policies. Replace them with a property assessment and a quote when available.

## Resolution and calculations

The resolver prefers the structured state code or full name. If missing or invalid, it checks a trailing address state, including before a ZIP+4, and accepts it only when the ZIP code agrees. Without a ZIP code it needs the full "street, city, state" form. City and ZIP alone do not select a state. The feed has no county field, and these tables have no verified city or ZIP estimates. Unknown locations require manual input because this dataset has no national fallback.

Each expense independently inherits the statewide estimate, then any applicable Settings change, then the property adjustment. Removing an adjustment restores the next applicable value. A zero adjustment remains in force.

Annual tax equals assumed price multiplied by the effective rate. The annual insurance amount stays fixed when price changes. Rental profit deducts each once per year. Flip holding costs add one twelfth of each annual amount to monthly utilities and multiply the total by the holding period, including fractional months.

When updating the data, compare both source columns for all 51 jurisdictions, update their reference years and policy basis, and run `npm test -- src/lib/deal/geography.test.ts`.
