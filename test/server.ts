import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

const TOKEN = "secret-token-123";

export function createFakeApi(): Server {
  return createServer((request, response) => {
    void handle(request, response);
  });
}

async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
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
