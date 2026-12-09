import { timingSafeEqual } from "node:crypto";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import type { z } from "zod";
import { AppError, ERROR_CODES, type ErrorCode } from "@/core/errors";
import { requireBrand } from "./auth/access";
import { currentSession, type Session } from "./auth/session";
import { devToolsOn } from "./settings";

// The only way a route is defined. It gives every route the same input check,
// the same success shape `{ data }`, the same failure shape `{ error }`, and
// makes each route say who may call it.

type RouteContext = { params: Promise<Record<string, string | string[] | undefined>> };
type Params = Record<string, string>;

type HandlerArgs<Input> = {
  input: Input;
  params: Params;
  request: Request;
  session: Session | null;
  requester: string;
};

// "public": anyone. "dev": only where the dev tools are on. "job": only the
// host's scheduler, which sends the job secret. A function names the brand the
// request touches, and only that brand's people get through.
type Access = "public" | "dev" | "job" | ((params: Params) => string | Promise<string>);

type RouteOptions<Input> = {
  access: Access;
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

function flatten(params: Record<string, string | string[] | undefined>): Params {
  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, Array.isArray(value) ? value.join("/") : (value ?? "")]),
  );
}

// A browser names the page a change came from. A change sent from another
// site is refused, on top of the session cookie not travelling with it.
function fromThisSite(request: Request): boolean {
  if (request.method === "GET" || request.method === "HEAD") return true;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// The proxy in front of the app sets the first; the second is the fallback.
function requesterOf(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return request.headers.get("x-real-ip") ?? forwarded ?? "unknown";
}

// The scheduler sends "Bearer <CRON_SECRET>". With no secret set, jobs are off.
function fromScheduler(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const sent = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}

export function defineRoute<Input = undefined>(options: RouteOptions<Input>) {
  return async (request: Request, context: RouteContext): Promise<Response> => {
    try {
      await connection();
      if (!fromThisSite(request)) throw new AppError("forbidden", "Requests must come from this site");
      const params = flatten((await context.params) ?? {});
      if (options.access === "dev" && !devToolsOn()) throw new AppError("not_found", "Not found");
      if (options.access === "job" && !fromScheduler(request)) throw new AppError("not_found", "Not found");
      const session = await currentSession();
      if (typeof options.access === "function") await requireBrand(session, await options.access(params));
      const input = options.input ? await readInput(request, options.input) : (undefined as Input);
      const result = await options.handler({ input, params, request, session, requester: requesterOf(request) });
      return result instanceof Response ? result : Response.json({ data: result ?? null });
    } catch (error) {
      // Next.js pauses a route by throwing; that is not a failure.
      unstable_rethrow(error);
      if (error instanceof AppError) return fail(error.code, error.message, error.field);
      console.error("[route]", error);
      return fail("internal", "Something went wrong on our side");
    }
  };
}
