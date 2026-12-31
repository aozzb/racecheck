# Interview questions

Questions about how racecheck works, with plain-English answers. Added to at each checkpoint.

## CP0

**Why does a test tool need exit codes?**
Other programs, such as GitHub Actions, do not read the printed text. They look at the exit code: `0` means success and anything else means failure. Without it, CI would stay green when a test failed.

**Why is there a typecheck script if the build already handles TypeScript?**
tsup removes the types to produce JavaScript, but it does not check that they are correct. `tsc --noEmit` does the checking and writes no files.

**Why do the tests start the fake API on port 0?**
Port 0 asks the operating system for any free port, so the tests cannot clash with a server already running on port 4000.

**What happens from typing `npm run dev` to the exit code being set?**
npm runs the `dev` script. tsup bundles `src/` into `dist/cli.js`, and if that works, Node runs the file. `cli.ts` calls `sendRequest`, compares the returned status with the expected one, and prints pass or fail through `report.ts`. Then it sets `process.exitCode` to `0` or `1`, and Node exits with that code once nothing is left to do.

**Does `fetch` throw an error on a 404?**
No. A 404 is still a complete response, so `fetch` returns it and we compare its status like any other. `fetch` throws when it cannot get a response at all, for example when the server is down or the address does not exist. `cli.ts` catches that error, prints a clear message, and counts the test as failed.

**Why does `sendRequest` return a result instead of printing pass or fail?**
It has one job: send a request and say what came back. It does not know what the test expected. This makes it easy to test, because a test can check the returned value instead of reading printed text. It also means race testing can call the same function 50 times and count the results.

## CP1

**Why validate the file with Zod when TypeScript already has types?**
TypeScript types disappear when the code is built, so they cannot check a file the user writes. Zod checks the real data while the program runs. The TypeScript types are inferred from the Zod schema, so the two cannot drift apart.

**Why treat the response body as `unknown` instead of `any`?**
The server can send anything. `any` turns type checking off, so a wrong guess would only fail at runtime. `unknown` makes us check the value before using it.

**How does the timeout work?**
Each request gets `AbortSignal.timeout(10_000)`. If the full response, including the body, has not arrived in 10 seconds, the signal cancels the request and an error is thrown. The runner catches it, fails that test, and moves on to the next one.
