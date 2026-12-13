// Asks a model through OpenRouter for one JSON answer, trying each model in
// turn until one answers with JSON that the caller's check accepts. Used only
// when OPENROUTER_API_KEY is set; the pretend engine needs no key.

import { spent } from "./meter";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const WAIT_MS = 60_000;

export type Usage = { model: string; promptTokens: number; completionTokens: number; costUsd: number | null };
export type Asked<Value> = { value: Value; usage: Usage };

// Images go as data URLs alongside the text, for models that can see. Some
// models think before answering and that thinking spends maxTokens, so the
// effort is kept low for jobs that need an answer more than deliberation.
// The task names what the call was for, in the record of what AI cost.
type Request = { task: string; system: string; user: string; maxTokens: number; temperature: number; images?: string[]; effort?: "low" | "medium" | "high" };

export function openRouterConfigured(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

// Models sometimes wrap JSON in a code fence or a sentence; take the object.
function parseObject(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("No JSON object in the answer");
  return JSON.parse(text.slice(start, end + 1));
}

async function askOne(model: string, request: Request): Promise<{ text: string; usage: Usage }> {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Gen8r" },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: request.system },
        { role: "user", content: request.images?.length ? [{ type: "text", text: request.user }, ...request.images.map((url) => ({ type: "image_url", image_url: { url } }))] : request.user },
      ],
      max_tokens: request.maxTokens,
      temperature: request.temperature,
      ...(request.effort ? { reasoning: { effort: request.effort } } : {}),
      response_format: { type: "json_object" },
      usage: { include: true },
    }),
    signal: AbortSignal.timeout(WAIT_MS),
  });
  if (!response.ok) throw new Error(`${model} answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 200)}`);
  const body = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
  };
  const text = body.choices?.[0]?.message?.content ?? "";
  const usage = { model, promptTokens: body.usage?.prompt_tokens ?? 0, completionTokens: body.usage?.completion_tokens ?? 0, costUsd: body.usage?.cost ?? null };
  spent({ task: request.task, ...usage });
  return { text, usage };
}

export async function askJson<Value>(models: readonly string[], request: Request, accept: (raw: unknown) => Value): Promise<Asked<Value>> {
  const failures: string[] = [];
  for (const model of models) {
    try {
      const { text, usage } = await askOne(model, request);
      return { value: accept(parseObject(text)), usage };
    } catch (error) {
      const reason = `${model}: ${(error as Error).message.slice(0, 300)}`;
      console.warn(`[ai] trying the next model after ${reason}`);
      failures.push(reason);
    }
  }
  throw new Error(`No model gave a usable answer. ${failures.join(" | ")}`);
}
