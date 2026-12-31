export function printPass(name: string, durationMs: number): void {
  console.log(`PASS  ${name} (${Math.round(durationMs)} ms)`);
}

export function printFail(name: string, reason: string): void {
  console.log(`FAIL  ${name}`);
  console.log(`      ${reason}`);
}
