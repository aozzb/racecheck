export type RequestOptions = {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
};

export type ApiResponse = {
  status: number;
  body: unknown;
  durationMs: number;
};

export const DEFAULT_TIMEOUT_MS = 10_000;

export async function sendRequest(
  options: RequestOptions,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<ApiResponse> {
  const headers = new Headers(options.headers);
  let body: string | undefined;
  if (typeof options.body === "string") {
    body = options.body;
  } else if (options.body !== undefined) {
    body = JSON.stringify(options.body);
    if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  }

  const start = performance.now();
  const response = await fetch(options.url, {
    method: options.method,
    headers,
    body,
    // By default fetch follows redirects and hides the 3xx status. We want to check it.
    redirect: "manual",
    signal: AbortSignal.timeout(timeoutMs),
  });
  // The response is only finished once the whole body has arrived.
  const text = await response.text();
  return {
    status: response.status,
    body: parseBody(text),
    durationMs: performance.now() - start,
  };
}

/** Explains why sendRequest threw. */
export function describeRequestError(error: unknown, timeoutMs: number): string {
  if (error instanceof Error && error.name === "TimeoutError") {
    return `timed out after ${timeoutMs / 1000} seconds`;
  }
  // fetch puts the real reason, such as ECONNREFUSED, in `cause`. Without a cause, the message
  // itself is not safe to print: for a bad header it contains the header's value.
  if (error instanceof Error && error.cause instanceof Error) {
    const cause = error.cause;
    return "code" in cause ? `network error (${cause.code})` : `network error (${cause.message})`;
  }
  return "could not be sent, check the URL and headers";
}

// Not every response is JSON, for example an HTML error page. Those stay as text.
function parseBody(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
