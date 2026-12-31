import { printFail, printPass } from "./report.js";
import { sendRequest } from "./request.js";

// Hardcoded for CP0. CP1 replaces this with tests read from a YAML file.
const test = {
  name: "health check works",
  method: "GET",
  url: "http://localhost:4000/health",
  expectedStatus: 200,
};

async function runTest(): Promise<boolean> {
  try {
    const result = await sendRequest(test.method, test.url);
    if (result.status !== test.expectedStatus) {
      printFail(test.name, `expected status ${test.expectedStatus}, got ${result.status}`);
      return false;
    }
    printPass(test.name, result.durationMs);
    return true;
  } catch {
    printFail(test.name, `could not complete ${test.method} ${test.url} (is the server running?)`);
    return false;
  }
}

const passed = await runTest();
// Setting exitCode instead of calling process.exit() lets Node finish printing first.
process.exitCode = passed ? 0 : 1;
