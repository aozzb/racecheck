import { afterEach, beforeEach, expect, test } from "vitest";
import { runTests } from "../src/runner.js";
import type { NormalTest, RaceTest, TestCase } from "../src/schema.js";
import { startFakeApi } from "./start-server.js";

let api: Awaited<ReturnType<typeof startFakeApi>>;

beforeEach(async () => {
  api = await startFakeApi();
});

afterEach(() => api.stop());

function run(tests: TestCase[], timeoutMs = 5000) {
  return runTests({ baseUrl: api.baseUrl, tests }, () => {}, timeoutMs);
}

function redeem(path: string): RaceTest {
  return {
    name: "redeem",
    request: `POST /coupons/WELCOME/${path}`,
    race: 50,
    expect: { 201: 1, 409: 49 },
  };
}

const savedOnce: NormalTest = {
  name: "saved once",
  request: "GET /coupons/WELCOME",
  expect: { status: 200, "body.redemptions": 1 },
};

test("the fixed endpoint passes, and the coupon was redeemed once", async () => {
  const [race, saved] = await run([redeem("redeem"), savedOnce]);
  expect(race.failures).toEqual([]);
  expect(race.statusCounts).toEqual(new Map([[201, 1], [409, 49]]));
  expect(saved.failures).toEqual([]);
});

test("the broken endpoint fails, and the coupon was redeemed more than once", async () => {
  const [race, saved] = await run([redeem("redeem-broken"), savedOnce]);
  // The exact number changes from run to run, so only check that it is more than 1.
  expect(race.statusCounts?.get(201)).toBeGreaterThan(1);
  expect(race.failures[0]).toMatch(/^status 201: expected 1, got \d+$/);
  expect(saved.failures).toHaveLength(1);
});

test("all copies are in progress at the same moment", async () => {
  const gather: RaceTest = {
    name: "gather",
    request: "POST /gather",
    race: 50,
    expect: { 200: 50 },
  };
  const [race] = await run([gather]);
  expect(race.failures).toEqual([]);
  expect(api.maxInFlight()).toBe(50);
});

test("one failed request does not hide the other results", async () => {
  const drop: RaceTest = {
    name: "drop",
    request: "POST /drop-first",
    race: 10,
    expect: { 200: 10 },
  };
  const [race] = await run([drop]);
  expect(race.statusCounts).toEqual(new Map([[200, 9]]));
  expect(race.failures).toEqual([
    "status 200: expected 10, got 9",
    expect.stringMatching(/^1 got no response: network error/),
  ]);
});

test("a status code that is not listed is a failure", async () => {
  const missing: RaceTest = {
    name: "missing",
    request: "POST /missing",
    race: 3,
    expect: { 201: 3 },
  };
  const [race] = await run([missing]);
  expect(race.failures).toEqual([
    "status 201: expected 3, got 0",
    'status 404: got 3, but it is not listed in "expect"',
  ]);
});

test("a race that times out does not stop the run", async () => {
  const hang: RaceTest = { name: "hang", request: "GET /hang", race: 3, expect: { 200: 3 } };
  const health: NormalTest = { name: "health", request: "GET /health", expect: { status: 200 } };
  const [race, after] = await run([hang, health], 200);
  expect(race.failures).toContain("3 got no response: timed out after 0.2 seconds");
  expect(after.failures).toEqual([]);
});

test("an unsaved variable fails the race without sending anything", async () => {
  const [race] = await run([{ ...redeem("redeem"), headers: { Authorization: "{{token}}" } }]);
  expect(race.failures).toEqual(['variable "token" was never saved']);
  expect(api.requestCount()).toBe(0);
});
