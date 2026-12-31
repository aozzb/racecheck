import { expect, test } from "vitest";
import { loadTestFile, parseTestFile } from "../src/load.js";

function errorsFor(secondTest: string): string[] {
  const result = parseTestFile(`
baseUrl: http://localhost:4000
tests:
  - { name: first, request: GET /health, expect: { status: 200 } }
  - ${secondTest}
`);
  return result.ok ? [] : result.errors;
}

test("accepts a valid file", () => {
  expect(
    errorsFor(
      '{ name: login, request: POST /login, body: { a: 1 }, expect: { status: 200, body.a: 1 }, save: { token: body.token } }',
    ),
  ).toEqual([]);
});

test.each([
  ["{ name: login works, expect: { status: 200 } }", 'test 2 ("login works"): missing "request"'],
  ["{ request: GET /, expect: { status: 200 } }", 'test 2: missing "name"'],
  ["{ name: a, request: GET / }", 'test 2 ("a"): missing "expect"'],
  ["{ name: a, request: GET /, expect: {} }", 'test 2 ("a"): missing "expect.status"'],
  ["{ name: a, request: /login, expect: { status: 200 } }", 'test 2 ("a"): "request" must look like "POST /login"'],
  ["{ name: a, request: GET /, expct: 1, expect: { status: 200 } }", 'test 2 ("a"): unknown field "expct"'],
  ["{ name: a, request: GET /, body: { a: 1 }, expect: { status: 200 } }", 'test 2 ("a"): "body" is not allowed on a GET or HEAD request'],
  ['{ name: a, request: GET /, expect: { status: 200, body.a: "{{token}}" } }', 'test 2 ("a"): "expect.body.a" cannot use variables'],
  ["{ name: a, request: GET /, expect: { status: 200 }, save: { t: token } }", 'test 2 ("a"): "save.t" must be a path such as "body.token"'],
  ["just text", 'test 2: must be a set of fields such as "name: ..."'],
])("explains the mistake in %s", (yaml, message) => {
  expect(errorsFor(yaml)).toEqual([message]);
});

test("rejects race until it is supported", () => {
  expect(errorsFor("{ name: a, request: GET /, race: 5, expect: { status: 200 } }")).toEqual([
    'test 2 ("a"): unknown field "race"',
  ]);
});

test("reports a YAML mistake with its line, without quoting the file", () => {
  const result = parseTestFile('tests:\n  - headers: { Authorization: "secret }\n');
  expect(result.ok).toBe(false);
  if (result.ok) return;
  expect(result.errors[0]).toMatch(/^invalid YAML: .* at line \d+/);
  expect(result.errors[0]).not.toContain("secret");
});

test("reports an empty file and a missing file", async () => {
  expect(parseTestFile("")).toEqual({
    ok: false,
    errors: ['must be a set of fields such as "baseUrl: ..."'],
  });
  expect(await loadTestFile("no-such-file.yml")).toEqual({
    ok: false,
    errors: ['cannot read "no-such-file.yml", check that the file exists'],
  });
});
