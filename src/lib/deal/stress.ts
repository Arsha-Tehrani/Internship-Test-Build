import { flipFinancials, rentalFinancials, downside } from "./calculate";
import type { DealInputs, Side } from "./types";

type Change = (inputs: DealInputs) => Partial<DealInputs>;
interface Scenario {
  name: string;
  /** Finishes "... would bring this below your minimum." */
  cause: string;
  change: Change;
}

const { repairs, resale, longer, rent, running, empty, flip, rental } = downside;

const SCENARIOS: Record<Side, Scenario[]> = {
  flip: [
    { name: "Repairs cost 25% more", cause: "A 25% increase in repairs", change: repairs },
    { name: "Sells for 10% less", cause: "A 10% lower resale value", change: resale },
    { name: "Takes 2 months longer", cause: "Holding it 2 months longer", change: longer },
    { name: "All of these at once", cause: "All of these at once", change: flip },
  ],
  rental: [
    { name: "Rent is 10% lower", cause: "A 10% lower rent", change: rent },
    { name: "Running costs are 15% higher", cause: "A 15% increase in running costs", change: running },
    { name: "Empty 1 more month a year", cause: "One more empty month a year", change: empty },
    { name: "All of these at once", cause: "All of these at once", change: rental },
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
  const run = (changed: DealInputs) => (side === "flip" ? flipFinancials(changed) : rentalFinancials(changed));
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
