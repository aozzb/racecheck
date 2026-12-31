// Experiment 1: how often is the broken endpoint caught, and the fixed one wrongly failed?
import { describeMachine, runCli, saveRaw, startServer, writeRaceFile } from "./helpers.ts";

const RUNS = 100;
const RACE_SIZES = [2, 10, 50];

type Row = { label: string; race: number; run: number; exitCode: number; responses: string };

async function measure(label: string, endpoint: string, gapMs: number, raceSizes: number[]) {
  const server = await startServer(gapMs);
  const rows: Row[] = [];
  for (const race of raceSizes) {
    const file = await writeRaceFile(server.baseUrl, endpoint, race);
    for (let run = 1; run <= RUNS; run++) {
      const { exitCode, output } = await runCli(file);
      const responses = output.match(/responses: (.*)/)?.[1] ?? "no result";
      // A network error or timeout is not a caught race, so stop instead of counting it.
      if (exitCode > 1 || output.includes("got no response") || responses === "no result") {
        throw new Error(`unexpected result for ${label}, race ${race}:\n${output}`);
      }
      rows.push({ label, race, run, exitCode, responses });
    }
  }
  server.child.kill();
  return { rows, realGapMs: server.realGapMs };
}

// Small delays do not matter much for these, so they run side by side to save time.
const sideBySide = await Promise.all(
  RACE_SIZES.flatMap((race) => [
    measure("fixed", "redeem", 0, [race]),
    measure("broken, 20 ms gap", "redeem-broken", 20, [race]),
  ]),
);
// Small delays can hide a 1 ms gap, so this one runs alone.
const fast = await measure("broken, 1 ms gap", "redeem-broken", 1, RACE_SIZES);

const rows = [...sideBySide.flatMap((result) => result.rows), ...fast.rows];
const csv = rows.map((r) => `"${r.label}",${r.race},${r.run},${r.exitCode},"${r.responses}"`);
await saveRaw("detection.csv", ["endpoint,race,run,exit_code,responses", ...csv, ""].join("\n"));

const summary = [
  `Runs that racecheck failed, out of ${RUNS}. For the fixed endpoint, any failure is wrong.`,
  "",
  "endpoint             race 2   race 10   race 50",
];
for (const label of ["fixed", "broken, 20 ms gap", "broken, 1 ms gap"]) {
  const failed = RACE_SIZES.map(
    (race) => rows.filter((r) => r.label === label && r.race === race && r.exitCode === 1).length,
  );
  summary.push(
    `${label.padEnd(18)} ${failed.map((count, i) => String(count).padStart([8, 10, 10][i])).join("")}`,
  );
}
summary.push(
  "",
  `Measured median wait, server idle: "20 ms" took ${sideBySide[1].realGapMs.toFixed(1)} ms, "1 ms" took ${fast.realGapMs.toFixed(1)} ms.`,
  describeMachine(),
  "",
);
await saveRaw("detection-summary.txt", summary.join("\n"));
console.log(summary.join("\n"));
