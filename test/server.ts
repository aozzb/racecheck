import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { setImmediate as letOthersRun } from "node:timers/promises";

const TOKEN = "secret-token-123";

type State = {
  /** How many times the WELCOME coupon was redeemed. It should never go above 1. */
  redemptions: number;
  /** Responses that POST /gather is holding back. */
  waiting: ServerResponse[];
  hasDropped: boolean;
};

/** brokenGapMs is how long the broken endpoint waits between its check and its save. */
export function createFakeApi(brokenGapMs = 20): Server {
  const state: State = { redemptions: 0, waiting: [], hasDropped: false };
  return createServer((request, response) => {
    void handle(request, response, state, brokenGapMs);
  });
}

async function handle(
  request: IncomingMessage,
  response: ServerResponse,
  state: State,
  brokenGapMs: number,
): Promise<void> {
  const body = await readJson(request);

  switch (`${request.method} ${request.url}`) {
    case "GET /health":
      return sendJson(response, 200, { ok: true });

    case "GET /old-health":
      response.writeHead(302, { Location: "/health" }).end();
      return;

    case "POST /login": {
      const { email, password } = (body ?? {}) as { email?: unknown; password?: unknown };
      if (email !== "a@test.com" || password !== "test123") {
        return sendJson(response, 401, { error: "wrong email or password" });
      }
      return sendJson(response, 200, { token: TOKEN, user: { id: 5, email } });
    }

    case "GET /me":
      if (request.headers.authorization !== `Bearer ${TOKEN}`) {
        return sendJson(response, 401, { error: "not logged in" });
      }
      return sendJson(response, 200, { id: 5, email: "a@test.com" });

    case "POST /coupons/WELCOME/reset":
      state.redemptions = 0;
      return sendJson(response, 200, { redemptions: 0 });

    case "GET /coupons/WELCOME":
      return sendJson(response, 200, { redemptions: state.redemptions });

    // Deliberate race: other requests run during the wait, and they also see an unused coupon.
    case "POST /coupons/WELCOME/redeem-broken":
      if (state.redemptions > 0) return sendJson(response, 409, { error: "already redeemed" });
      await wait(brokenGapMs); // Stands in for a slow database.
      state.redemptions++;
      return sendJson(response, 201, { redeemed: true });

    // No await between the check and the save, so no other request can run in between.
    case "POST /coupons/WELCOME/redeem":
      if (state.redemptions > 0) return sendJson(response, 409, { error: "already redeemed" });
      state.redemptions++;
      return sendJson(response, 201, { redeemed: true });

    // Answers nobody until 50 requests are waiting, so it only works if they are sent together.
    case "POST /gather":
      state.waiting.push(response);
      if (state.waiting.length === 50) {
        for (const waiting of state.waiting.splice(0)) sendJson(waiting, 200, { ok: true });
      }
      return;

    // Cuts the connection of the first request only, to test a network error inside a race.
    case "POST /drop-first":
      if (!state.hasDropped) {
        state.hasDropped = true;
        request.socket.destroy();
        return;
      }
      return sendJson(response, 200, { ok: true });

    // Sends back what it received, so tests can check exactly what was sent.
    case "POST /echo":
      return sendJson(response, 200, { contentType: request.headers["content-type"], body });

    // Never answers, to test the timeout.
    case "GET /hang":
      return;

    default:
      return sendJson(response, 404, { error: "not found", path: request.url });
  }
}

// setTimeout is too coarse for short waits: on Windows, 1 ms can take about 15 ms.
// This checks the clock again and again, and lets other requests run in between.
export async function wait(ms: number): Promise<void> {
  const end = performance.now() + ms;
  while (performance.now() < end) await letOthersRun();
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  let text = "";
  for await (const chunk of request) text += chunk;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

// True only for `node test/server.ts`, so tests can import this file without using port 4000.
if (import.meta.main) {
  createFakeApi().listen(4000, () => {
    console.log("Fake API running at http://localhost:4000");
  });
}
