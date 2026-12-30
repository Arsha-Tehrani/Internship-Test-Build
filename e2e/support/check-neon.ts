import { testDatabase } from "./neon-database";

/** Runs before the first test, so a wrong setup stops the run before anything is saved. */
export default function checkNeon() {
  testDatabase();
}
