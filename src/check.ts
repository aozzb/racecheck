import { isDeepStrictEqual } from "node:util";
import type { ApiResponse } from "./request.js";
import type { Expected } from "./schema.js";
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
