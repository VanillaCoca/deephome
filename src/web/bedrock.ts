// 服务端专用：通过原生 HTTP 调 AWS Bedrock 上的 Sonnet。
// - Anthropic Messages 格式 + "anthropic_version": "bedrock-2023-05-31"
// - 鉴权：Authorization: Bearer <AWS_BEARER_TOKEN_BEDROCK>
// - 不引入任何 SDK，只用 fetch。key 只在服务端读，绝不下发浏览器。

const REGION = process.env.AWS_REGION || "us-east-2";
const MODEL_ID = process.env.BEDROCK_MODEL_ID || "us.anthropic.claude-sonnet-4-6";
const ENDPOINT = `https://bedrock-runtime.${REGION}.amazonaws.com`;

export type Role = "user" | "assistant";
/** One part of a message in the format of the Messages API: text, tool_use, tool_result or thinking. */
export interface Block { type: string; text?: string; id?: string; name?: string; input?: any; [more: string]: unknown }
export interface BedrockMessage { role: Role; content: string | Block[] }

export interface BedrockChatInput {
  messages: BedrockMessage[];
  system?: string | Block[];
  maxTokens?: number;
  tools?: object[]; // Anthropic tools 定义（用于工具调用）
  /** `{ type: "none" }` asks for words only. */
  toolChoice?: { type: "auto" | "none" };
}
/** What arrives while the model writes: pieces of text, a tool starting, and at the end the whole message, to be sent back as it is. */
export type Piece = { type: "text"; text: string } | { type: "tool"; name: string } | { type: "message"; content: Block[]; stop: string | null; usage?: Record<string, number> };

function requestOf(input: BedrockChatInput) {
  const key = bedrockKey();
  if (!key) throw new Error("缺少 Bedrock API key（在 .env 设 AWS_BEARER_TOKEN_BEDROCK 或 AWS_BEDROCK_API_KEY）");
  return {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ anthropic_version: "bedrock-2023-05-31", max_tokens: input.maxTokens ?? 1024, messages: input.messages, ...(input.system ? { system: input.system } : {}), ...(input.tools ? { tools: input.tools } : {}), ...(input.toolChoice ? { tool_choice: input.toolChoice } : {}) }),
  };
}
// 返回 Anthropic 原始响应：{ id, content:[...], stop_reason, usage, ... }
export async function bedrockChat(input: BedrockChatInput): Promise<any> {
  const res = await fetch(`${ENDPOINT}/model/${MODEL_ID}/invoke`, requestOf(input));
  if (!res.ok) throw new Error(`Bedrock ${res.status}: ${await res.text()}`);
  return res.json();
}

/**
 * Bedrock streams in frames of its own (application/vnd.amazon.eventstream): the length of the frame, the length of its
 * headers and a checksum, 4 bytes each, then the headers, the payload and another checksum. HTTPS already protects the
 * bytes, so the checksums are not computed again. The payload of a "chunk" holds one event of the Messages API in base64.
 */
export async function* framesOf(body: AsyncIterable<Uint8Array>): AsyncGenerator<any> {
  let rest = new Uint8Array(0); const words = new TextDecoder();
  for await (const part of body) {
    const both = new Uint8Array(rest.length + part.length); both.set(rest); both.set(part, rest.length); rest = both;
    while (rest.length >= 12) {
      const head = new DataView(rest.buffer, rest.byteOffset), size = head.getUint32(0), headers = head.getUint32(4); if (size < 16 || size > 16e6) throw new Error("Bedrock: not an event stream");
      if (rest.length < size) break;
      const payload = JSON.parse(words.decode(rest.subarray(12 + headers, size - 4)) || "{}"); rest = rest.slice(size);
      if (typeof payload.bytes !== "string") throw new Error(`Bedrock: ${payload.message ?? "the stream broke off"}`);
      yield JSON.parse(Buffer.from(payload.bytes, "base64").toString("utf8"));
    }
  }
}
/** The events of one message, put together again. */
export async function* piecesOf(events: AsyncIterable<any>): AsyncGenerator<Piece> {
  const content: Block[] = [], inputs: string[] = []; let stop: string | null = null, usage: Record<string, number> | undefined;
  for await (const event of events) {
    if (event.type === "message_start") usage = event.message?.usage;
    else if (event.type === "content_block_start") { content[event.index] = { ...event.content_block }; inputs[event.index] = ""; if (event.content_block?.type === "tool_use" && typeof event.content_block.name === "string") yield { type: "tool", name: event.content_block.name }; }
    else if (event.type === "content_block_delta") {
      const block = content[event.index], { delta } = event; if (!block) continue;
      if (delta.type === "text_delta") { block.text = (block.text ?? "") + delta.text; yield { type: "text", text: delta.text }; }
      else if (delta.type === "input_json_delta") inputs[event.index] += delta.partial_json;
      else if (delta.type === "thinking_delta") block.thinking = String(block.thinking ?? "") + delta.thinking;
      else if (delta.type === "signature_delta") block.signature = delta.signature;
    } else if (event.type === "content_block_stop") {
      const block = content[event.index];
      // A message that was cut off at its limit can end in the middle of a tool call. Its stop says so, and nobody runs that call.
      if (block?.type === "tool_use") try { block.input = JSON.parse(inputs[event.index] || "{}"); } catch { block.input = {}; }
    }
    else if (event.type === "message_delta") { stop = event.delta?.stop_reason ?? stop; usage = { ...usage, ...event.usage }; }
  }
  if (!stop) throw new Error("Bedrock: the stream ended early");
  yield { type: "message", content: content.filter(Boolean), stop, usage };
}
export async function* bedrockStream(input: BedrockChatInput, signal?: AbortSignal): AsyncGenerator<Piece> {
  const res = await fetch(`${ENDPOINT}/model/${MODEL_ID}/invoke-with-response-stream`, { ...requestOf(input), signal });
  if (!res.ok || !res.body) throw new Error(`Bedrock ${res.status}: ${(await res.text()).slice(0, 500)}`);
  yield* piecesOf(framesOf(res.body as unknown as AsyncIterable<Uint8Array>));
}

// 从响应里取纯文本
export function textOf(resp: any): string {
  return (resp?.content ?? []).filter((b: any) => b?.type === "text").map((b: any) => b.text).join("");
}

// 把 Bedrock 封成意图引擎的 LLMAdapter（complete(prompt) -> text）
export function bedrockLLMAdapter() {
  return {
    async complete(prompt: string): Promise<string> {
      const r = await bedrockChat({ messages: [{ role: "user", content: prompt }], maxTokens: 800 });
      return textOf(r);
    },
  };
}

// 兼容两种命名：AWS_BEARER_TOKEN_BEDROCK（AI SDK 约定）或 AWS_BEDROCK_API_KEY
export function bedrockKey(): string | undefined {
  return process.env.AWS_BEARER_TOKEN_BEDROCK || process.env.AWS_BEDROCK_API_KEY;
}
export function hasBedrockKey(): boolean {
  return Boolean(bedrockKey());
}

export const bedrockModelInfo = { region: REGION, modelId: MODEL_ID, endpoint: ENDPOINT };
