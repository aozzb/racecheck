import colors from "picocolors";
import type { TestResult } from "./runner.js";

export function printResult(result: TestResult): void {
  const label = result.failures.length === 0 ? colors.green("PASS") : colors.red("FAIL");
  const time = result.durationMs === undefined ? "" : ` (${Math.round(result.durationMs)} ms)`;
  console.log(`${label}  ${result.name}${time}`);
  if (result.statusCounts !== undefined) {
    console.log(`      responses: ${formatCounts(result.statusCounts)}`);
  }
  for (const failure of result.failures) console.log(`      ${failure}`);
}

export function printSummary(results: TestResult[]): void {
  const failed = results.filter((result) => result.failures.length > 0).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
}

export function printErrors(errors: string[]): void {
  for (const error of errors) console.error(`${colors.red("ERROR")} ${error}`);
}

/** Formats counts as: 1 x 201, 49 x 409 */
function formatCounts(counts: Map<number, number>): string {
  if (counts.size === 0) return "none";
  return [...counts]
    .sort(([a], [b]) => a - b)
    .map(([status, count]) => `${count} x ${status}`)
    .join(", ");
}
