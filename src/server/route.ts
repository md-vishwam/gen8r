import { connection } from "next/server";
import type { z } from "zod";
import { AppError, ERROR_CODES, type ErrorCode } from "@/core/errors";

// The only way a route is defined. It gives every route the same input check,
// the same success shape `{ data }` and the same failure shape `{ error }`.

type RouteContext = { params: Promise<Record<string, string | string[] | undefined>> };

type HandlerArgs<Input> = {
  input: Input;
  params: Record<string, string>;
  request: Request;
};

type RouteOptions<Input> = {
  input?: z.ZodType<Input>;
  handler: (args: HandlerArgs<Input>) => Promise<unknown>;
};

function fail(code: ErrorCode, message: string, field?: string): Response {
  return Response.json({ error: { code, message, field } }, { status: ERROR_CODES[code] });
}

async function readInput<Input>(request: Request, schema: z.ZodType<Input>): Promise<Input> {
  const raw: unknown =
    request.method === "GET"
      ? Object.fromEntries(new URL(request.url).searchParams)
      : await request.json().catch(() => ({}));
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new AppError("invalid_input", issue?.message ?? "Invalid input", issue?.path.join("."));
  }
  return parsed.data;
}

function flatten(params: Record<string, string | string[] | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, Array.isArray(value) ? value.join("/") : (value ?? "")]),
  );
}

export function defineRoute<Input = undefined>(options: RouteOptions<Input>) {
  return async (request: Request, context: RouteContext): Promise<Response> => {
    try {
      await connection();
      const params = flatten((await context.params) ?? {});
      const input = options.input ? await readInput(request, options.input) : (undefined as Input);
      const result = await options.handler({ input, params, request });
      return result instanceof Response ? result : Response.json({ data: result ?? null });
    } catch (error) {
      if (error instanceof AppError) return fail(error.code, error.message, error.field);
      console.error("[route]", error);
      return fail("internal", "Something went wrong on our side");
    }
  };
}
