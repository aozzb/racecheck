import { checkRace, checkResponse } from "./check.js";
import { sendRace } from "./race.js";
import {
  DEFAULT_TIMEOUT_MS,
  describeRequestError,
  sendRequest,
  type ApiResponse,
  type RequestOptions,
} from "./request.js";
import type { NormalTest, RaceTest, TestCase, TestFile } from "./schema.js";
import {
  findVariableNames,
  readBodyPath,
  replaceInPath,
  replaceInText,
  replaceInValue,
  type Variables,
} from "./variables.js";

export type TestResult = {
  name: string;
  /** Empty when the test passed. */
  failures: string[];
  /** Missing when no response arrived. */
  durationMs?: number;
  /** Only for a race: how many responses had each status code. */
  statusCounts?: Map<number, number>;
};

/** Runs the tests in file order and calls onResult as each one finishes. */
export async function runTests(
  file: TestFile,
  onResult: (result: TestResult) => void,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<TestResult[]> {
  const variables: Variables = new Map();
  const results: TestResult[] = [];
  for (const test of file.tests) {
    const result = await runTest(test, file.baseUrl, variables, timeoutMs);
    results.push(result);
    onResult(result);
  }
  return results;
}

async function runTest(
  test: TestCase,
  baseUrl: string,
  variables: Variables,
  timeoutMs: number,
): Promise<TestResult> {
  const { name, request, headers, body } = test;
  const unsaved = findVariableNames([request, headers, body]).filter((v) => !variables.has(v));
  if (unsaved.length > 0) {
    return { name, failures: unsaved.map((v) => `variable "${v}" was never saved`) };
  }

  const options = buildRequest(test, baseUrl, variables);
  return "race" in test
    ? runRaceTest(test, options, timeoutMs)
    : runNormalTest(test, options, variables, timeoutMs);
}

async function runRaceTest(
  test: RaceTest,
  options: RequestOptions,
  timeoutMs: number,
): Promise<TestResult> {
  const result = await sendRace(options, test.race, timeoutMs);
  return {
    name: test.name,
    failures: checkRace(result, test.expect),
    durationMs: result.durationMs,
    statusCounts: result.statusCounts,
  };
}

async function runNormalTest(
  test: NormalTest,
  options: RequestOptions,
  variables: Variables,
  timeoutMs: number,
): Promise<TestResult> {
  const { name, request } = test;

  let response: ApiResponse;
  try {
    response = await sendRequest(options, timeoutMs);
  } catch (error) {
    // Print the request as written in the file, because the final URL can contain saved values.
    return { name, failures: [`${request}: ${describeRequestError(error, timeoutMs)}`] };
  }

  const failures = checkResponse(response, test.expect);
  if (failures.length === 0) {
    failures.push(...saveVariables(test.save ?? {}, response.body, variables));
  }
  return { name, failures, durationMs: response.durationMs };
}

function buildRequest(test: TestCase, baseUrl: string, variables: Variables): RequestOptions {
  const space = test.request.indexOf(" ");
  const path = test.request.slice(space + 1);
  const headers = Object.entries(test.headers ?? {}).map(([key, value]) => [
    key,
    replaceInText(value, variables),
  ]);
  return {
    method: test.request.slice(0, space),
    url: baseUrl.replace(/\/$/, "") + replaceInPath(path, variables),
    headers: Object.fromEntries(headers),
    body: replaceInValue(test.body, variables),
  };
}

/** Saves all the values, or none of them if any is missing. Returns the failures. */
function saveVariables(
  save: Record<string, string>,
  body: unknown,
  variables: Variables,
): string[] {
  const entries = Object.entries(save).map(([name, path]) => ({
    name,
    path,
    value: readBodyPath(body, path),
  }));
  const missing = entries.filter((entry) => entry.value === undefined);
  if (missing.length > 0) {
    return missing.map(({ name, path }) => `cannot save "${name}": ${path} is missing`);
  }
  for (const { name, value } of entries) variables.set(name, value);
  return [];
}
