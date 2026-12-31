import { z } from "zod";
import { findVariableNames } from "./variables.js";

const REQUEST_LINE = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \/.*$/;
const BODY_PATH = /^body(\.[^.]+)+$/;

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

const testSchema = z
  .strictObject({
    name: z.string().min(1),
    request: z.string().regex(REQUEST_LINE, 'must look like "POST /login"'),
    headers: z
      .record(z.string(), z.string("must be text, so put quotes around it"))
      .optional(),
    body: z
      .union(
        [z.record(z.string(), z.unknown()), z.array(z.unknown()), z.string()],
        "must be an object, a list or text",
      )
      .optional(),
    expect: expectSchema,
    save: z
      .record(z.string(), z.string().regex(BODY_PATH, 'must be a path such as "body.token"'))
      .optional(),
  })
  .superRefine((test, context) => {
    if (test.body !== undefined && /^(GET|HEAD) /.test(test.request)) {
      context.addIssue({
        code: "custom",
        path: ["body"],
        message: "is not allowed on a GET or HEAD request",
      });
    }
  });

export const testFileSchema = z.strictObject({
  baseUrl: z.url({ protocol: /^https?$/, error: "must be a URL such as http://localhost:4000" }),
  tests: z.array(testSchema).min(1, "must contain at least one test"),
});

export type TestFile = z.infer<typeof testFileSchema>;
export type TestCase = z.infer<typeof testSchema>;
export type Expected = z.infer<typeof expectSchema>;
