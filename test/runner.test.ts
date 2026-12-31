import { afterEach, beforeEach, expect, test } from "vitest";
import { runTests } from "../src/runner.js";
import type { NormalTest, TestCase } from "../src/schema.js";
import { startFakeApi } from "./start-server.js";

let api: Awaited<ReturnType<typeof startFakeApi>>;

beforeEach(async () => {
  api = await startFakeApi();
});

afterEach(() => api.stop());

const health: NormalTest = { name: "health", request: "GET /health", expect: { status: 200 } };
const login: NormalTest = {
  name: "login",
  request: "POST /login",
  body: { email: "a@test.com", password: "test123" },
  expect: { status: 200 },
  save: { token: "body.token", id: "body.user.id" },
};
const me: NormalTest = {
  name: "me",
  request: "GET /me",
  headers: { Authorization: "Bearer {{token}}" },
  expect: { status: 200, "body.email": "a@test.com" },
};

async function failuresOf(tests: TestCase[], baseUrl = api.baseUrl): Promise<string[][]> {
  const results = await runTests({ baseUrl, tests }, () => {}, 200);
  return results.map((result) => result.failures);
}

test("a login passes its token to the next test", async () => {
  expect(await failuresOf([login, me])).toEqual([[], []]);
});

test("variables work in the path and keep their type in the body", async () => {
  const path: TestCase = {
    name: "path",
    request: "GET /users/{{id}}",
    expect: { status: 404, "body.path": "/users/5" },
  };
  const echo: TestCase = {
    name: "echo",
    request: "POST /echo",
    body: { id: "{{id}}" },
    expect: { status: 200, "body.body": { id: 5 } },
  };
  expect(await failuresOf([login, path, echo])).toEqual([[], [], []]);
});

test("an unsaved variable fails the test without sending a request", async () => {
  expect(await failuresOf([me])).toEqual([['variable "token" was never saved']]);
  expect(api.requestCount()).toBe(0);
});

test("a failed test saves nothing", async () => {
  const wrongExpect = { ...login, expect: { status: 201 } };
  expect(await failuresOf([wrongExpect, me])).toEqual([
    ["expected status 201, got 200"],
    ['variable "token" was never saved'],
  ]);
});

test("a missing save path fails the test and saves nothing", async () => {
  const badSave = { ...login, save: { token: "body.token", other: "body.nope" } };
  expect(await failuresOf([badSave, me])).toEqual([
    ['cannot save "other": body.nope is missing'],
    ['variable "token" was never saved'],
  ]);
});

test("a timeout does not stop the run", async () => {
  const hang: TestCase = { name: "hang", request: "GET /hang", expect: { status: 200 } };
  expect(await failuresOf([hang, health])).toEqual([
    ["GET /hang: timed out after 0.2 seconds"],
    [],
  ]);
});

test("a network error does not stop the run", async () => {
  const stopped = await startFakeApi();
  await stopped.stop();
  expect(await failuresOf([health, health], stopped.baseUrl)).toEqual([
    ["GET /health: network error (ECONNREFUSED)"],
    ["GET /health: network error (ECONNREFUSED)"],
  ]);
});

test("a bad header value is never printed", async () => {
  const badHeader = { ...health, headers: { Authorization: "secret\nvalue" } };
  expect(await failuresOf([badHeader, health])).toEqual([
    ["GET /health: could not be sent, check the URL and headers"],
    [],
  ]);
});
