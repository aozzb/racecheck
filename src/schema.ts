import { z } from "zod";
import { findVariableNames } from "./variables.js";

const REQUEST_LINE = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \/.*$/;
const BODY_PATH = /^body(\.[^.]+)+$/;
const STATUS_CODE = /^[1-5]\d\d$/;

const COUNT_MESSAGE = 'must be a count, a race expects counts such as "201: 1"';
const RACE_MESSAGE = "must be a whole number from 2 to 1000";

const expectSchema = z
  .object({ status: z.number().int().min(100).max(599) })
  .catchall(z.unknown())
  .superRefine((expected, context) => {
    for (const [key, value] of Object.entries(expected)) {
      if (key !== "status" && !BODY_PATH.test(key)) {
        context.addIssue({
          code: "custom",
          path: [key],
          message: 'is not a valid check, use "status" or a path such as "body.user.email"',
        });
      }
      // Failure messages print expected values, so a variable here could reveal a token.
      if (findVariableNames(value).length > 0) {
        context.addIssue({ code: "custom", path: [key], message: "cannot use variables" });
      }
    }
  });

// Fields that normal tests and race tests share.
const sharedFields = {
  name: z.string().min(1),
  request: z.string().regex(REQUEST_LINE, 'must look like "POST /login"'),
  headers: z.record(z.string(), z.string("must be text, so put quotes around it")).optional(),
  body: z
    .union(
      [z.record(z.string(), z.unknown()), z.array(z.unknown()), z.string()],
      "must be an object, a list or text",
    )
    .optional(),
};

const normalTestSchema = z
  .strictObject({
    ...sharedFields,
    expect: expectSchema,
    save: z
      .record(z.string(), z.string().regex(BODY_PATH, 'must be a path such as "body.token"'))
      .optional(),
  })
  .superRefine(rejectBodyOnGet);

const raceExpectSchema = z
  .record(z.string(), z.number(COUNT_MESSAGE).int(COUNT_MESSAGE).min(0, COUNT_MESSAGE))
  .superRefine((expected, context) => {
    for (const key of Object.keys(expected)) {
      if (!STATUS_CODE.test(key)) {
        context.addIssue({
          code: "custom",
          path: [key],
          message: 'is not a status code, a race expects counts such as "201: 1"',
        });
      }
    }
  });

const raceTestSchema = z
  .strictObject({
    ...sharedFields,
    race: z.number(RACE_MESSAGE).int(RACE_MESSAGE).min(2, RACE_MESSAGE).max(1000, RACE_MESSAGE),
    expect: raceExpectSchema,
    // Listed only to give a clearer message than "unknown field".
    save: z.never("is not allowed on a race test").optional(),
  })
  .superRefine(rejectBodyOnGet)
  .superRefine((test, context) => {
    const total = Object.values(test.expect).reduce((sum, count) => sum + count, 0);
    if (total !== test.race) {
      context.addIssue({
        code: "custom",
        path: ["expect"],
        message: `counts add up to ${total}, but "race" is ${test.race}`,
      });
    }
  });

// Choosing the schema by hand gives errors for one kind of test. A Zod union would mix both kinds.
const testSchema = z.unknown().transform((data, context): NormalTest | RaceTest => {
  const isRace = typeof data === "object" && data !== null && "race" in data;
  const result = isRace ? raceTestSchema.safeParse(data) : normalTestSchema.safeParse(data);
  if (result.success) return result.data;
  for (const issue of result.error.issues) context.addIssue({ ...issue });
  return z.NEVER;
});

function rejectBodyOnGet(
  test: { request: string; body?: unknown },
  context: z.RefinementCtx,
): void {
  if (test.body !== undefined && /^(GET|HEAD) /.test(test.request)) {
    context.addIssue({
      code: "custom",
      path: ["body"],
      message: "is not allowed on a GET or HEAD request",
    });
  }
}

export const testFileSchema = z.strictObject({
  baseUrl: z.url({ protocol: /^https?$/, error: "must be a URL such as http://localhost:4000" }),
  tests: z.array(testSchema).min(1, "must contain at least one test"),
});

export type TestFile = z.infer<typeof testFileSchema>;
export type NormalTest = z.infer<typeof normalTestSchema>;
export type RaceTest = z.infer<typeof raceTestSchema>;
export type TestCase = NormalTest | RaceTest;
export type Expected = z.infer<typeof expectSchema>;
export type ExpectedCounts = z.infer<typeof raceExpectSchema>;
