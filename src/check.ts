import { isDeepStrictEqual } from "node:util";
import type { RaceResult } from "./race.js";
import type { ApiResponse } from "./request.js";
import type { Expected, ExpectedCounts } from "./schema.js";
import { readBodyPath } from "./variables.js";

/** Returns one message for each check that failed, so an empty list means a pass. */
export function checkResponse(response: ApiResponse, expected: Expected): string[] {
  const { status, ...bodyChecks } = expected;
  const failures: string[] = [];

  if (response.status !== status) {
    failures.push(`expected status ${status}, got ${response.status}`);
  }
  for (const [path, expectedValue] of Object.entries(bodyChecks)) {
    const actual = readBodyPath(response.body, path);
    if (actual === undefined) {
      failures.push(`${path}: expected ${JSON.stringify(expectedValue)}, but it is missing`);
    } else if (!isDeepStrictEqual(actual, expectedValue)) {
      failures.push(
        `${path}: expected ${JSON.stringify(expectedValue)}, got ${JSON.stringify(actual)}`,
      );
    }
  }
  return failures;
}

/** Compares the status code counts of a race. An empty list means a pass. */
export function checkRace(result: RaceResult, expected: ExpectedCounts): string[] {
  const failures: string[] = [];

  for (const [status, expectedCount] of Object.entries(expected)) {
    const actualCount = result.statusCounts.get(Number(status)) ?? 0;
    if (actualCount !== expectedCount) {
      failures.push(`status ${status}: expected ${expectedCount}, got ${actualCount}`);
    }
  }
  for (const [status, count] of result.statusCounts) {
    if (!Object.hasOwn(expected, String(status))) {
      failures.push(`status ${status}: got ${count}, but it is not listed in "expect"`);
    }
  }
  for (const [reason, count] of result.errorCounts) {
    failures.push(`${count} got no response: ${reason}`);
  }
  return failures;
}
