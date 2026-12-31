export type Variables = Map<string, unknown>;

const PLACEHOLDER = /\{\{\s*([^{}]+?)\s*\}\}/g;
const ONLY_PLACEHOLDER = /^\{\{\s*([^{}]+?)\s*\}\}$/;

/** Lists every variable name used anywhere inside a value. */
export function findVariableNames(value: unknown): string[] {
  const text = JSON.stringify(value) ?? "";
  const names = [...text.matchAll(PLACEHOLDER)].map((match) => match[1]);
  return [...new Set(names)];
}

/** Replaces {{name}} inside a piece of text. The result is always text. */
export function replaceInText(text: string, variables: Variables): string {
  return text.replace(PLACEHOLDER, (_match, name: string) => toText(variables.get(name)));
}

/** Like replaceInText, but a value such as "a/b" or "x&y" cannot change the shape of the URL. */
export function replaceInPath(path: string, variables: Variables): string {
  return path.replace(PLACEHOLDER, (_match, name: string) =>
    // encodeURIComponent throws on broken Unicode, so toWellFormed repairs it first.
    encodeURIComponent(toText(variables.get(name)).toWellFormed()),
  );
}

/** Replaces {{name}} everywhere in a body, including inside nested objects and lists. */
export function replaceInValue(value: unknown, variables: Variables): unknown {
  if (typeof value === "string") {
    // A value that is only "{{id}}" keeps its type, so the number 5 is not sent as "5".
    const onlyPlaceholder = value.match(ONLY_PLACEHOLDER);
    return onlyPlaceholder ? variables.get(onlyPlaceholder[1]) : replaceInText(value, variables);
  }
  if (Array.isArray(value)) {
    return value.map((item) => replaceInValue(item, variables));
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        replaceInText(key, variables),
        replaceInValue(item, variables),
      ]),
    );
  }
  return value;
}

/** Reads a path such as "body.user.email". Returns undefined if any part is missing. */
export function readBodyPath(body: unknown, path: string): unknown {
  let current = body;
  for (const key of path.split(".").slice(1)) {
    // hasOwn ignores built-in properties such as "constructor" that every object inherits.
    if (typeof current !== "object" || current === null || !Object.hasOwn(current, key)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

function toText(value: unknown): string {
  return typeof value === "string" ? value : JSON.stringify(value);
}
