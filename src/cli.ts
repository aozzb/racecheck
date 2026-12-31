#!/usr/bin/env node
import { parseArgs } from "node:util";
import { loadTestFile } from "./load.js";
import { printErrors, printResult, printSummary } from "./report.js";
import { runTests } from "./runner.js";

const USAGE = "usage: racecheck <file.yml>";

function readFilePath(): string | undefined {
  try {
    const { positionals } = parseArgs({ allowPositionals: true });
    return positionals.length === 1 ? positionals[0] : undefined;
  } catch {
    // parseArgs throws on an unknown option such as --foo.
    return undefined;
  }
}

async function main(): Promise<number> {
  const path = readFilePath();
  if (path === undefined) {
    printErrors([USAGE]);
    return 2;
  }

  const loaded = await loadTestFile(path);
  if (!loaded.ok) {
    printErrors(loaded.errors);
    return 2;
  }

  const results = await runTests(loaded.file, printResult);
  printSummary(results);
  return results.every((result) => result.failures.length === 0) ? 0 : 1;
}

// Setting exitCode instead of calling process.exit() lets Node finish printing first.
process.exitCode = await main();
