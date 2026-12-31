import type { AddressInfo } from "node:net";
import { createFakeApi } from "./server.js";

export async function startFakeApi() {
  const server = createFakeApi();
  let requestCount = 0;
  server.on("request", () => requestCount++);
  // Port 0 asks the operating system for any free port, so tests never clash with port 4000.
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://localhost:${port}`,
    requestCount: () => requestCount,
    stop: () => new Promise((resolve) => server.close(resolve)),
  };
}
