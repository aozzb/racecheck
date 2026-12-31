// Experiment 2: how much time passes between the first and last of 50 requests arriving?
import { once } from "node:events";
import { describeMachine, runCli, saveRaw, startServer, writeRaceFile } from "./helpers.ts";

const RUNS = 100;
const RACE = 50;

const server = await startServer(0);
const file = await writeRaceFile(server.baseUrl, "redeem", RACE);
const spreads: number[] = [];

for (let run = 1; run <= RUNS; run++) {
  await runCli(file);
  server.child.send("arrivals");
  const [message] = await once(server.child, "message");
  const { arrivals } = message as { arrivals: number[] };
  if (arrivals.length !== RACE) throw new Error(`run ${run}: ${arrivals.length} arrivals`);
  spreads.push(Math.max(...arrivals) - Math.min(...arrivals));
}
server.child.kill();

const csv = spreads.map((spread, i) => `${i + 1},${spread.toFixed(2)}`);
await saveRaw("arrival-spread.csv", ["run,first_to_last_ms", ...csv, ""].join("\n"));

const sorted = spreads.toSorted((a, b) => a - b);
const at = (percent: number) => sorted[Math.ceil((percent / 100) * RUNS) - 1].toFixed(1);
const summary = [
  `Time from the first to the last of ${RACE} requests reaching the server, over ${RUNS} runs.`,
  "",
  `fastest ${at(1)} ms, median ${at(50)} ms, 95th percentile ${at(95)} ms, slowest ${at(100)} ms`,
  "",
  "Measured when the server starts handling each request, so it includes the server's own work.",
  describeMachine(),
  "",
].join("\n");
await saveRaw("arrival-spread-summary.txt", summary);
console.log(summary);
