import { afterAll, beforeAll, expect, test } from "vitest";
import { sendRequest } from "../src/request.js";
import { startFakeApi } from "./start-server.js";

let api: Awaited<ReturnType<typeof startFakeApi>>;

beforeAll(async () => {
  api = await startFakeApi();
});

afterAll(() => api.stop());

test("returns the status, body and duration", async () => {
  const response = await sendRequest({ method: "GET", url: `${api.baseUrl}/health` });
  expect(response.status).toBe(200);
  expect(response.body).toEqual({ ok: true });
  expect(response.durationMs).toBeGreaterThan(0);
});

test("returns error statuses instead of throwing", async () => {
  const response = await sendRequest({ method: "GET", url: `${api.baseUrl}/missing` });
  expect(response.status).toBe(404);
});

test("does not follow redirects", async () => {
  const response = await sendRequest({ method: "GET", url: `${api.baseUrl}/old-health` });
  expect(response.status).toBe(302);
});

test("sends an object body as JSON", async () => {
  const url = `${api.baseUrl}/echo`;
  const response = await sendRequest({ method: "POST", url, body: { a: 1 } });
  expect(response.body).toEqual({ contentType: "application/json", body: { a: 1 } });
});

test("keeps a Content-Type set by the test", async () => {
  const response = await sendRequest({
    method: "POST",
    url: `${api.baseUrl}/echo`,
    headers: { "content-type": "application/vnd.api+json" },
    body: { a: 1 },
  });
  expect(response.body).toEqual({ contentType: "application/vnd.api+json", body: { a: 1 } });
});
