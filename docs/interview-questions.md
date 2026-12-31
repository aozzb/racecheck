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

**How does the token get from the login response into the next test's header?**
The login test has `save: { token: body.token }`. When that test passes, the runner reads `body.token` from the response and stores it in a `Map` under the name `token`. The next test has the header `Bearer {{token}}`. Just before sending it, `variables.ts` replaces `{{token}}` with the value from the `Map`.

**Why is a broken YAML file exit code `2` instead of `1`?**
They mean different things. `1` means the tests ran and at least one failed, so the API may have a bug. `2` means nothing ran, because the file or the arguments are wrong. A person or a CI script can tell from the code whether to look at the API or at the test file.

**If a test uses a variable that was never saved, why not send the request anyway?**
The API would receive the text `{{token}}` or an empty value, and probably answer `401`. That looks like a login bug, when the real cause is that an earlier test did not save the token. Stopping early gives a message that names the variable. It also avoids changing data with a wrong request.

## CP2

**What is a race condition, using the coupon as an example?**
It is a bug where the result depends on timing. Two requests both check that the coupon is unused, both see that it is, and both redeem it. Each request is correct on its own. The bug only shows when they overlap.

**Why is there a GET test after the race if the status codes were already checked?**
Status codes only show what the API said. Some APIs answer every duplicate with a success code, and an API could also say `409` but still save twice. The GET checks what was really saved.

**If racecheck passes, does that prove there is no race condition?**
No. It only shows that none appeared in that run. The requests leave very close together, but not at exactly the same instant, so a very small gap between check and save could be missed.

**Why does the broken endpoint fail and the fixed one pass?**
The broken endpoint checks that the coupon is unused, waits 20 ms, and then saves. Other requests run during that wait and also see an unused coupon, so many of them get `201`. The fixed endpoint checks and saves with no `await` in between. Node cannot switch to another request there, so the first request saves before the second one checks. Exactly one gets `201` and the rest get `409`.

**Why use `Promise.allSettled` instead of `Promise.all`?**
`Promise.all` rejects as soon as one request fails, so one network error would hide the other 49 results. `Promise.allSettled` waits for every request and reports each one as succeeded or failed, so we can count them all.

**Would the fixed endpoint still be safe with two copies of the server sharing a database?**
No. It is only safe because one Node process runs one piece of JavaScript at a time. Two processes can both read "unused" from the database before either one saves. The check and the save must then be one step inside the database, for example `UPDATE coupons SET used = true WHERE code = 'WELCOME' AND used = false`, and then checking that one row changed. For "store this once", a unique constraint does the same job.

## CP3

**How do you know racecheck works?**
I measured it. Over 600 runs against a broken endpoint, it caught the race 597 times. Over 300 runs against the fixed one, it never failed it wrongly. The raw data is in `docs/experiments/`.

**Why did it miss the race 3 times?**
The requests do not leave at exactly the same instant. If the first request finishes saving before any other one checks, no race happens in that run. All 3 misses were with 2 or 10 copies, where there are fewer chances to overlap. With 50 copies there were no misses in 200 runs.

**What did you learn from testing the webhook service?**
Its duplicate protection holds up: 50 copies of one event were stored once, in 10 out of 10 runs. The database does the real work, with a unique constraint on the application and the idempotency key. I also ran it without a key to prove the test can fail, and it stored 50 events.

**Why run the webhook test once without the idempotency key?**
To prove that the test can fail. If a test always passes, it might not be checking anything. Without the key, the service treats all 50 requests as new events, so it stored 50 and racecheck failed the test. That shows the 10 passes with the key mean something.

**What does `bin` in `package.json` do when someone runs `npx racecheck`?**
`bin` connects the command name `racecheck` to the file `dist/cli.js`. `npx` downloads the package if it is not installed, looks up the command in `bin`, and runs that file with the user's arguments. The first line of the file, `#!/usr/bin/env node`, tells Mac and Linux to run it with Node. On Windows, npm creates a small script that does the same.
