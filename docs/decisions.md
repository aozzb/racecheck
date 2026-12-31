# Decisions

One entry per real choice: what was chosen, the options considered, why, and the trade-off.

## CP0: Run the fake API directly with Node

- **What:** start it with `node test/server.ts`.
- **Options:** run the TypeScript file directly, add a tool such as `tsx`, or compile it first.
- **Why:** current Node versions can run TypeScript by removing the types, so no extra dependency is needed.
- **Trade-off:** needs a recent Node (`package.json` asks for 24.11 or newer), and TypeScript features that generate code, such as enums, are not allowed. `erasableSyntaxOnly` in `tsconfig.json` catches those.

## CP0: Set process.exitCode instead of calling process.exit()

- **What:** `cli.ts` sets `process.exitCode` and lets the program end by itself.
- **Options:** `process.exitCode`, or `process.exit()`.
- **Why:** `process.exit()` stops immediately and can cut off output that is still being written.
- **Trade-off:** the program only ends once nothing is left running, so a forgotten timer or open connection could keep it alive.

## CP0: Do not follow redirects

- **What:** requests use `redirect: "manual"`.
- **Options:** follow redirects (the `fetch` default), or return them as they are.
- **Why:** a test must be able to check a 3xx status. If redirects were followed, it would only see the final status.
- **Trade-off:** to test the page a redirect leads to, the user has to write a second test.

## CP1: Unknown fields are errors

- **What:** a field that is not in the schema makes the file invalid.
- **Options:** report unknown fields, or ignore them.
- **Why:** a typo such as `expct:` should be reported, not silently skipped.
- **Trade-off:** a file written for a newer version of racecheck will not run on an older one.

## CP1: Variables keep their type

- **What:** if a body value is only `"{{id}}"`, the saved value is sent with its own type. Inside longer text it becomes text.
- **Options:** keep the type, or always turn variables into text.
- **Why:** an API that expects the number `5` may reject the text `"5"`.
- **Trade-off:** there are two behaviours to remember, and no direct way to send a saved number as text on its own.

## CP1: Variables are not allowed in `expect`

- **What:** using `{{name}}` in `expect` makes the file invalid.
- **Options:** allow it, allow it but hide the values, or reject it.
- **Why:** failure messages print the expected value, which could be a saved token.
- **Trade-off:** a test cannot check that a field equals a saved value. Also, the actual value of a checked body field is still printed on failure, so avoid checking secret fields.

## CP1: A missing `save` path fails the test

- **What:** if a value to save is not in the response, the test fails and none of its values are saved.
- **Options:** fail this test, or continue and let a later test fail.
- **Why:** the error appears where the mistake is.
- **Trade-off:** there is no way to save an optional value.

## CP1: Variables in a path are URL-encoded

- **What:** a saved value `a/b` becomes `a%2Fb` in the request path.
- **Options:** encode the value, or insert it unchanged.
- **Why:** characters such as `/`, `?` and `&` in a value could otherwise change which URL is requested.
- **Trade-off:** a saved value that is itself a whole path, such as `/orders/5`, cannot be used as a path.

## CP2: Promise.allSettled instead of Promise.all

- **What:** a race waits for its copies with `Promise.allSettled`.
- **Options:** `Promise.all`, or `Promise.allSettled`.
- **Why:** `Promise.all` rejects at the first failure, so one network error would hide the other 49 results.
- **Trade-off:** the race always waits for its slowest copy, up to the 10-second timeout.

## CP2: Requests with no response are counted separately

- **What:** timeouts and network errors are counted by reason, next to the status codes, and always fail the race.
- **Options:** count them separately, ignore them, or stop the race.
- **Why:** the user sees every result, and an incomplete race never counts as a pass.
- **Trade-off:** one unlucky network error fails a race that was otherwise correct.

## CP2: `race` must be from 2 to 1000

- **What:** any other number makes the file invalid.
- **Options:** no limit, or a fixed range.
- **Why:** one copy is not a race, and a typo such as `50000` could flood an API.
- **Trade-off:** nobody can send more than 1000 at once, but this is not a load testing tool.

## CP2: Separate rules for normal tests and race tests

- **What:** the code checks if a test has a `race` field, then uses one of two Zod schemas.
- **Options:** two schemas chosen by hand, a Zod union, or one schema with extra checks.
- **Why:** a union tries both schemas and cannot tell which kind of test the user meant, so its errors are unclear. One schema would give looser TypeScript types.
- **Trade-off:** a few lines of code that a union would not need.

## CP2: No `body.` checks on a race

- **What:** `expect` on a race only takes status code counts.
- **Options:** only counts, or also checks on each response body.
- **Why:** it keeps the format simple, and a GET test after the race checks what was really saved.
- **Trade-off:** racecheck cannot compare the 50 response bodies with each other.
