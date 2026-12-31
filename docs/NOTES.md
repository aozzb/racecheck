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
