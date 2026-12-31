# Interview questions

Questions about how racecheck works, with plain-English answers. Added to at each checkpoint.

## CP0

**Why does a test tool need exit codes?**
Other programs, such as GitHub Actions, do not read the printed text. They look at the exit code: `0` means success and anything else means failure. Without it, CI would stay green when a test failed.

**Why is there a typecheck script if the build already handles TypeScript?**
tsup removes the types to produce JavaScript, but it does not check that they are correct. `tsc --noEmit` does the checking and writes no files.

**Why do the tests start the fake API on port 0?**
Port 0 asks the operating system for any free port, so the tests cannot clash with a server already running on port 4000.
