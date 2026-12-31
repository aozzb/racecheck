import {
  describeRequestError,
  sendRequest,
  type ApiResponse,
  type RequestOptions,
} from "./request.js";

export type RaceResult = {
  /** How many responses had each status code. */
  statusCounts: Map<number, number>;
  /** How many requests got no response, for each reason. */
  errorCounts: Map<string, number>;
  /** From sending the first request to the last one finishing. */
  durationMs: number;
};

/** Sends the same request `count` times at once and counts what came back. */
export async function sendRace(
  options: RequestOptions,
  count: number,
  timeoutMs: number,
): Promise<RaceResult> {
  const start = performance.now();
  // Nothing is awaited while the copies are created, so all of them start before any can finish.
  const requests = Array.from({ length: count }, () => sendRequest(options, timeoutMs));
  // Promise.all would stop at the first failure and hide the other results.
  const outcomes = await Promise.allSettled(requests);
  return { ...countOutcomes(outcomes, timeoutMs), durationMs: performance.now() - start };
}

function countOutcomes(outcomes: PromiseSettledResult<ApiResponse>[], timeoutMs: number) {
  const statusCounts = new Map<number, number>();
  const errorCounts = new Map<string, number>();
  for (const outcome of outcomes) {
    if (outcome.status === "fulfilled") {
      addOne(statusCounts, outcome.value.status);
    } else {
      addOne(errorCounts, describeRequestError(outcome.reason, timeoutMs));
    }
  }
  return { statusCounts, errorCounts };
}

function addOne<Key>(counts: Map<Key, number>, key: Key): void {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}
