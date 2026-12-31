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
