import type { z } from "zod";

/** What every save returns: it worked, or a sentence saying why not. */
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

export const fail = (error = "That didn't save. Try again in a moment.") => ({ ok: false as const, error });

export function validate<T extends z.ZodType>(schema: T, input: unknown) {
  const result = schema.safeParse(input);
  return result.success
    ? { data: result.data, failure: undefined }
    : { data: undefined, failure: fail(result.error.issues[0].message) };
}
