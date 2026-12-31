import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, test } from "vitest";
import { sendRequest } from "../src/request.js";
import { createFakeApi } from "./server.js";

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createFakeApi();
  // Port 0 asks the operating system for any free port, so tests never clash with port 4000.
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://localhost:${port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("returns the status and how long the request took", async () => {
  const result = await sendRequest("GET", `${baseUrl}/health`);
  expect(result.status).toBe(200);
  expect(result.durationMs).toBeGreaterThan(0);
});

test("returns error statuses instead of throwing", async () => {
  const result = await sendRequest("GET", `${baseUrl}/missing`);
  expect(result.status).toBe(404);
});

test("does not follow redirects", async () => {
  const result = await sendRequest("GET", `${baseUrl}/old-health`);
  expect(result.status).toBe(302);
});
