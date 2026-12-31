import { expect, test } from "vitest";
import {
  findVariableNames,
  readBodyPath,
  replaceInPath,
  replaceInText,
  replaceInValue,
} from "../src/variables.js";

const variables = new Map<string, unknown>([
  ["id", 5],
  ["token", "abc"],
  ["odd", "a/b?c"],
]);

test("finds each variable name once, at any depth", () => {
  expect(findVariableNames(["/{{id}}", { a: ["{{ token }}", "{{id}}"] }])).toEqual(["id", "token"]);
  expect(findVariableNames([undefined, { a: { b: 1 } }])).toEqual([]);
});

test("replaces variables inside text", () => {
  expect(replaceInText("Bearer {{token}}", variables)).toBe("Bearer abc");
});

test("encodes values placed in a path", () => {
  expect(replaceInPath("/items/{{odd}}", variables)).toBe("/items/a%2Fb%3Fc");
});

test("keeps the type when the value is only a variable", () => {
  expect(replaceInValue({ a: "{{id}}", b: "no. {{id}}", c: ["{{id}}"] }, variables)).toEqual({
    a: 5,
    b: "no. 5",
    c: [5],
  });
});

test("reads nested paths and list items", () => {
  const body = { user: { email: "a@test.com" }, items: [{ id: 7 }], empty: null };
  expect(readBodyPath(body, "body.user.email")).toBe("a@test.com");
  expect(readBodyPath(body, "body.items.0.id")).toBe(7);
  expect(readBodyPath(body, "body.empty")).toBeNull();
});

test("returns undefined for a missing path", () => {
  expect(readBodyPath({ a: 1 }, "body.a.b")).toBeUndefined();
  expect(readBodyPath("plain text", "body.a")).toBeUndefined();
  expect(readBodyPath({}, "body.constructor")).toBeUndefined();
});
