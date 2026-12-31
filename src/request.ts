export type RequestResult = {
  status: number;
  durationMs: number;
};

export async function sendRequest(method: string, url: string): Promise<RequestResult> {
  const start = performance.now();
  // By default fetch follows redirects and hides the 3xx status. We want to check it.
  const response = await fetch(url, { method, redirect: "manual" });
  // The response is only finished once the whole body has arrived.
  await response.text();
  return { status: response.status, durationMs: performance.now() - start };
}
