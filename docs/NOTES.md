# Notes

One entry per checkpoint: what was built, how it works, which files to read in order, and problems hit.

## CP0: Setup and first request

**What was built:** the project setup, a small fake API, and a CLI that sends one hardcoded request, checks the status code, prints pass or fail, and sets the exit code. GitHub Actions runs typecheck, tests and build on every push.

**How it works:**

1. `npm run dev` uses tsup to bundle `src/` into one file, `dist/cli.js`, then runs it with Node.
2. `cli.ts` calls `sendRequest`, which returns the status code and how long the request took.
3. `cli.ts` compares the status with the expected one and calls `report.ts` to print the result.
4. `cli.ts` sets the exit code: `0` for a pass, `1` for a fail. A network error also counts as a fail.

**Read in this order:**

1. `package.json`: the four scripts
2. `src/cli.ts`: the whole flow
3. `src/request.ts`: sending one request
4. `src/report.ts`: printing
5. `test/server.ts`: the fake API
6. `test/request.test.ts`: the tests
7. `.github/workflows/ci.yml`: the same checks on GitHub

**Problems hit:** none in the code. npm warned that it did not run esbuild's install script (esbuild is used inside tsup). The build works without it, so nothing was changed.

## CP1: YAML test runner

**What was built:** `racecheck tests.yml` reads a YAML file, checks it for mistakes, runs its tests in order, and prints a summary. Tests can check the status and body fields, and save values such as a login token for later tests.

**How it works:**

1. `cli.ts` reads the file path from the arguments. No path, or an unknown option, gives exit code `2`.
2. `load.ts` reads the file, parses the YAML, and checks it against the rules in `schema.ts`. Any mistake is turned into a message that names the test, and the exit code is `2`. No requests are sent.
3. `runner.ts` takes the tests one by one. If a test uses a variable that was never saved, it fails without sending a request.
4. `variables.ts` replaces each `{{name}}`, then `request.ts` sends the request with a 10-second timeout.
5. `check.ts` compares the response with `expect` and returns a list of failures. An empty list means the test passed.
6. If the test passed, the runner saves its variables in a `Map` that later tests use.
7. `report.ts` prints each result and the summary. `cli.ts` sets the exit code: `0` if every test passed, otherwise `1`.

**Read in this order:**

1. `tests.yml`: an example file
2. `src/cli.ts`: the whole flow
3. `src/schema.ts`: what a valid file looks like
4. `src/load.ts`: reading the file and explaining mistakes
5. `src/runner.ts`: the main loop
6. `src/variables.ts`: replacing `{{name}}` and reading body paths
7. `src/request.ts` and `src/check.ts`: sending and checking
8. `test/runner.test.ts`: the most useful tests to read

**Problems to know about:** two error messages could have printed secrets. A YAML error quotes the lines around the mistake, which could include a header, so only its first line is printed. `fetch` puts the value of a bad header in its error message, so a general message is printed instead. Tests cover both.

## CP2: Race testing

**What was built:** a test with `race: 50` sends 50 copies of its request at once, counts the responses by status code, and compares the counts with `expect`. The fake API has a broken and a fixed version of "redeem a coupon".

**How it works:**

1. `schema.ts` has one set of rules for normal tests and one for race tests. A test with a `race` field uses the race rules, for example that the counts must add up to `race`.
2. `runner.ts` replaces the variables once, then hands the finished request to `race.ts`.
3. `race.ts` starts all the copies before waiting for any of them. `Promise.allSettled` then waits until every copy has succeeded or failed.
4. It counts how many responses had each status code. Requests with no response are counted separately, by reason.
5. `check.ts` compares the counts with `expect`. A wrong count, a status code that is not listed, or a request with no response is a failure.
6. A normal GET test after the race checks what the API really saved.

**Why the broken endpoint fails:** it checks that the coupon is unused, waits 20 ms, and only then saves. During that wait other requests also see an unused coupon, so many of them get `201`.

**Why the fixed endpoint passes:** it checks and saves with no `await` in between. Node runs JavaScript one piece at a time and only switches to another request at an `await`, so the second request always sees the saved value.

**Read in this order:**

1. `tests.yml` and `race-broken.yml`: the same race on the fixed and the broken endpoint
2. `test/server.ts`: the two redeem endpoints
3. `src/race.ts`: sending and counting
4. `checkRace` in `src/check.ts`: comparing the counts
5. `src/runner.ts`: choosing between a normal test and a race
6. `src/schema.ts`: the race rules
7. `test/race.test.ts`: the tests

**Problems hit:** the first runs by hand gave 404 for every coupon request. An older copy of the fake API was still running on port 4000, without the new endpoints. After changing `test/server.ts`, stop the server and start it again.

## CP3: Prove it and publish

**What was built:** two experiments, a test of a real service, the README, and the npm package setup.

**How it works:**

1. `scripts/detection.ts` runs the built CLI 900 times: 100 runs for each of 3 race sizes on 3 endpoints. It counts how often the exit code is `1`.
2. `scripts/arrival-spread.ts` runs a race of 50 a hundred times. The server notes when each request arrives, and the script works out the time from first to last.
3. `scripts/experiment-server.ts` runs the fake API in its own process, so the server and the script do not compete for one thread.
4. `docs/experiments/webhook.yml` creates a new application, then sends one event 50 times with the same idempotency key.
5. In `package.json`, `bin` connects the command `racecheck` to `dist/cli.js`. The first line of `src/cli.ts` tells Mac and Linux to run that file with Node.
6. `prepublishOnly` runs typecheck, tests and build before every `npm publish`.

**Read in this order:**

1. `docs/results.md`: what was measured
2. `scripts/detection.ts` and `scripts/arrival-spread.ts`
3. `scripts/helpers.ts` and `scripts/experiment-server.ts`
4. `docs/experiments/webhook.yml`
5. `package.json`

**Problems hit:**

- The first detection run was wrong. `setTimeout` is coarse on Windows, so a "1 ms" gap took about 15.6 ms. The fake API now checks the clock in a loop and lets other requests run in between. Both gaps were then measured as correct, and the whole experiment was run again.
- The webhook service did not start at first. Its Docker image was older than its code and missed a package. Rebuilding the image fixed it.
