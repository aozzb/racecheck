import { execFile, fork, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { writeFile } from "node:fs/promises";
import { cpus, tmpdir } from "node:os";
import { join } from "node:path";

export type ExperimentServer = { child: ChildProcess; baseUrl: string; realGapMs: number };

export async function startServer(gapMs: number): Promise<ExperimentServer> {
  const child = fork(join(import.meta.dirname, "experiment-server.ts"), [String(gapMs)]);
  const [message] = await once(child, "message");
  const { port, realGapMs } = message as { port: number; realGapMs: number };
  return { child, baseUrl: `http://localhost:${port}`, realGapMs };
}

/** Writes a test file that resets the coupon and then races it. Returns its path. */
export async function writeRaceFile(
  baseUrl: string,
  endpoint: string,
  race: number,
): Promise<string> {
  const path = join(tmpdir(), `racecheck-${endpoint}-${race}-${new URL(baseUrl).port}.yml`);
  await writeFile(
    path,
    `baseUrl: ${baseUrl}
tests:
  - name: reset
    request: POST /coupons/WELCOME/reset
    expect: { status: 200 }
  - name: race
    request: POST /coupons/WELCOME/${endpoint}
    race: ${race}
    expect: { 201: 1, 409: ${race - 1} }
`,
  );
  return path;
}

/** Runs the built CLI in a new process, as a user would. */
export function runCli(file: string): Promise<{ exitCode: number; output: string }> {
  const cli = join(import.meta.dirname, "../dist/cli.js");
  return new Promise((resolve) => {
    const child = execFile(process.execPath, [cli, file], (_error, stdout, stderr) => {
      resolve({ exitCode: child.exitCode ?? -1, output: stdout + stderr });
    });
  });
}

export function saveRaw(name: string, content: string): Promise<void> {
  return writeFile(join(import.meta.dirname, "../docs/experiments", name), content);
}

export function describeMachine(): string {
  return `Machine: ${cpus()[0].model.trim()}, ${process.platform}, Node ${process.version}. Client and server on the same machine.`;
}
