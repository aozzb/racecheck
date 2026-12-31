import { createServer, type Server } from "node:http";

export function createFakeApi(): Server {
  return createServer((request, response) => {
    const route = `${request.method} ${request.url}`;

    if (route === "GET /health") {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ ok: true }));
      return;
    }

    if (route === "GET /old-health") {
      response.writeHead(302, { Location: "/health" });
      response.end();
      return;
    }

    response.writeHead(404, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ error: "not found" }));
  });
}

// True only for `node test/server.ts`, so tests can import this file without using port 4000.
if (import.meta.main) {
  createFakeApi().listen(4000, () => {
    console.log("Fake API running at http://localhost:4000");
  });
}
