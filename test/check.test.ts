import { expect, test } from "vitest";
import { checkResponse } from "../src/check.js";

const response = { status: 200, body: { id: 5, tags: ["a"], extra: true }, durationMs: 1 };

test("passes when the listed fields match, and ignores the rest", () => {
  expect(checkResponse(response, { status: 200, "body.id": 5, "body.tags": ["a"] })).toEqual([]);
});

test("reports every check that failed", () => {
  const expected = { status: 201, "body.id": "5", "body.name": "x" };
  expect(checkResponse(response, expected)).toEqual([
    "expected status 201, got 200",
    'body.id: expected "5", got 5',
    'body.name: expected "x", but it is missing',
  ]);
});
