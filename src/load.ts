import { readFile } from "node:fs/promises";
import { parse } from "yaml";
import type { z } from "zod";
import { testFileSchema, type TestFile } from "./schema.js";

export type LoadResult = { ok: true; file: TestFile } | { ok: false; errors: string[] };

export async function loadTestFile(path: string): Promise<LoadResult> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch {
    return { ok: false, errors: [`cannot read "${path}", check that the file exists`] };
  }
  return parseTestFile(text);
}

export function parseTestFile(text: string): LoadResult {
  let data: unknown;
  try {
    data = parse(text);
  } catch (error) {
    return { ok: false, errors: [`invalid YAML: ${firstLine(error)}`] };
  }

  const result = testFileSchema.safeParse(data);
  if (!result.success) {
    return { ok: false, errors: result.error.issues.map((issue) => describeIssue(issue, data)) };
  }
  return { ok: true, file: result.data };
}

// The other lines of a YAML error quote the file, which could show a token from a header.
function firstLine(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.split("\n")[0].replace(/:$/, "");
}

/** Turns a Zod issue into a message such as: test 2 ("login works"): missing "request" */
function describeIssue(issue: z.core.$ZodIssue, data: unknown): string {
  const [first, index, ...rest] = issue.path;
  const isInsideTest = first === "tests" && typeof index === "number";
  const where = isInsideTest ? `${describeTest(data, index)}: ` : "";
  const field = (isInsideTest ? rest : issue.path).join(".");

  if (issue.code === "unrecognized_keys") {
    const keys = issue.keys.map((key) => `"${key}"`).join(", ");
    return `${where}unknown field ${keys}`;
  }
  if (field === "") {
    return `${where}must be a set of fields such as "${isInsideTest ? "name" : "baseUrl"}: ..."`;
  }
  if (readPath(data, issue.path) === undefined) {
    return `${where}missing "${field}"`;
  }
  return `${where}"${field}" ${issue.message}`;
}

function describeTest(data: unknown, index: number): string {
  const name = readPath(data, ["tests", index, "name"]);
  return typeof name === "string" ? `test ${index + 1} ("${name}")` : `test ${index + 1}`;
}

function readPath(data: unknown, path: PropertyKey[]): unknown {
  let current = data;
  for (const key of path) {
    if (typeof current !== "object" || current === null) return undefined;
    current = (current as Record<PropertyKey, unknown>)[key];
  }
  return current;
}
