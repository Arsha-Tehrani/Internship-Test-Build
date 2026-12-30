import { calculateFlip, calculateRental } from "./calculate";
import type { DealInputs, Side } from "./types";

type Change = (inputs: DealInputs) => Partial<DealInputs>;
interface Scenario {
  name: string;
  /** Finishes "... would bring this below your minimum." */
  cause: string;
  change: Change;
}

const times = (value: number | null, by: number) => (value === null ? null : value * by);
const plus = (value: number | null, by: number) => (value === null ? null : value + by);

const repairs: Change = (i) => ({ repairs: times(i.repairs, 1.25) });
const resale: Change = (i) => ({ resaleValue: times(i.resaleValue, 0.9) });
const longer: Change = (i) => ({ holdingMonths: plus(i.holdingMonths, 2) });
const rent: Change = (i) => ({ monthlyRent: times(i.monthlyRent, 0.9) });
/** Everything it costs to run a rental. Vacancy is lost rent, not a cost, so it has its own scenario. */
const running: Change = (i) => ({
  managementRate: times(i.managementRate, 1.15), maintenanceRate: times(i.maintenanceRate, 1.15),
  taxRate: times(i.taxRate, 1.15), insurance: times(i.insurance, 1.15),
});
const empty: Change = (i) => ({ vacancyRate: i.vacancyRate === null ? null : Math.min(1, i.vacancyRate + 1 / 12) });
/** Each of these changes different values, so the order doesn't matter. */
const all = (...changes: Change[]): Change => (i) => Object.assign({}, ...changes.map((change) => change(i)));

const SCENARIOS: Record<Side, Scenario[]> = {
  flip: [
    { name: "Repairs cost 25% more", cause: "A 25% increase in repairs", change: repairs },
    { name: "Sells for 10% less", cause: "A 10% lower resale value", change: resale },
    { name: "Takes 2 months longer", cause: "Holding it 2 months longer", change: longer },
    { name: "All of these at once", cause: "All of these at once", change: all(repairs, resale, longer) },
  ],
  rental: [
    { name: "Rent is 10% lower", cause: "A 10% lower rent", change: rent },
    { name: "Running costs are 15% higher", cause: "A 15% increase in running costs", change: running },
    { name: "Empty 1 more month a year", cause: "One more empty month a year", change: empty },
    { name: "All of these at once", cause: "All of these at once", change: all(rent, running, empty) },
  ],
};

export interface StressRow {
  name: string;
  profit: number;
  return: number;
  /** Change in profit from the current numbers. */
  difference: number;
  qualified: boolean;
}

export interface StressTest {
  /** The current numbers first, then each scenario. */
  rows: StressRow[];
  observation: string;
}

/**
 * Runs the normal calculation again with worse inputs, so every cost that depends on them moves too.
 * Works on copies. Nothing she saved is touched. null when the option can't be worked out.
 */
export function stressTest(inputs: DealInputs, side: Side): StressTest | null {
  const run = (changed: DealInputs) => (side === "flip" ? calculateFlip(changed) : calculateRental(changed));
  const base = run(inputs);
  if (!base || base.return === null) return null;
  const row = (name: string, result: NonNullable<typeof base>): StressRow => ({
    name, profit: result.profit, return: result.return ?? 0, difference: result.profit - base.profit, qualified: result.qualified,
  });

  const rows = [row("Your current numbers", base)];
  let breaks: string | null = null;
  for (const { name, cause, change } of SCENARIOS[side]) {
    const result = run({ ...inputs, ...change(inputs) });
    if (!result || result.return === null) continue;
    rows.push(row(name, result));
    if (!result.qualified) breaks ??= cause;
  }

  const observation = !base.qualified
    ? `This ${side} is already below your minimum.`
    : breaks === null
      ? `This ${side} stays above your minimum in every one of these.`
      : `${breaks} would bring this ${side} below your minimum.`;
  return { rows, observation };
}
