// Runs the fake API in its own process, so it does not share a CPU thread with the script.
// Usage: experiment-server.ts <gap in ms for the broken endpoint>
import type { AddressInfo } from "node:net";
import { createFakeApi, wait } from "../test/server.ts";

const gapMs = Number(process.argv[2]);
let arrivals: number[] = [];

const server = createFakeApi(gapMs);
server.on("request", (request) => {
  if (request.url?.includes("/redeem")) arrivals.push(performance.now());
});

server.listen(0, async () => {
  const { port } = server.address() as AddressInfo;
  process.send?.({ port, realGapMs: await measureRealGap() });
});

// Any message from the script means: send me the arrival times since the last time I asked.
process.on("message", () => {
  process.send?.({ arrivals });
  arrivals = [];
});

/** Checks that the wait really takes as long as we say it does. Returns the median. */
async function measureRealGap(): Promise<number> {
  const samples: number[] = [];
  for (let i = 0; i < 50; i++) {
    const start = performance.now();
    await wait(gapMs);
    samples.push(performance.now() - start);
  }
  return samples.sort((a, b) => a - b)[25];
}
