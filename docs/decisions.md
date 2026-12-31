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
