import type { AddressInfo } from "node:net";
import { createFakeApi } from "./server.js";

export async function startFakeApi() {
  const server = createFakeApi();
  let requestCount = 0;
  let inFlight = 0;
  let maxInFlight = 0;
  server.on("request", (_request, response) => {
    requestCount++;
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    response.on("close", () => inFlight--);
  });
  // Port 0 asks the operating system for any free port, so tests never clash with port 4000.
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://localhost:${port}`,
    requestCount: () => requestCount,
    /** The most requests the server was handling at the same moment. */
    maxInFlight: () => maxInFlight,
    stop: () => new Promise((resolve) => server.close(resolve)),
  };
}
