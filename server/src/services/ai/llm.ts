/**
 * A tiny client for "OpenAI-compatible" chat APIs.
 *
 * Many providers accept the same request format (POST /chat/completions):
 * Groq, Google Gemini's compatibility endpoint, OpenRouter, and Ollama running
 * on your own computer. So one client works with all of them; you choose with
 * three settings: LLM_BASE_URL, LLM_API_KEY, LLM_MODEL.
 *
 * We use plain fetch instead of an SDK, so you can see exactly what goes over the wire.
 */

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmClient {
  readonly model: string;
  /** Ask for a reply that is a single JSON object, and return it parsed. */
  chatJson(messages: ChatMessage[], options?: { maxTokens?: number }): Promise<unknown>;
  /** Ask for a normal text reply. */
  chat(messages: ChatMessage[], options?: { maxTokens?: number }): Promise<string>;
}

export class LlmError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "LlmError";
  }
}

export interface OpenAICompatibleOptions {
  baseUrl: string; // e.g. https://api.groq.com/openai/v1
  apiKey: string;
  model: string;
  timeoutMs?: number;
  /** For "thinking" models: how much to reason before answering (sent as reasoning_effort) */
  reasoningEffort?: string;
  fetchImpl?: typeof fetch; // tests pass a fake
}

export class OpenAICompatibleClient implements LlmClient {
  readonly model: string;

  constructor(private readonly options: OpenAICompatibleOptions) {
    this.model = options.model;
  }

  async chat(messages: ChatMessage[], { maxTokens = 2048 } = {}): Promise<string> {
    return this.complete({ messages, max_tokens: maxTokens });
  }

  async chatJson(messages: ChatMessage[], { maxTokens = 2048 } = {}): Promise<unknown> {
    // response_format asks the provider to guarantee valid JSON (supported by Groq, OpenAI, Gemini, Ollama)
    const text = await this.complete({ messages, max_tokens: maxTokens, response_format: { type: "json_object" } });
    try {
      return JSON.parse(text);
    } catch {
      // Some models wrap JSON in ```json fences or add a sentence; pull out the {...} part
      const match = /\{[\s\S]*\}/.exec(text);
      if (match) return JSON.parse(match[0]);
      throw new LlmError("The model didn't reply with JSON.");
    }
  }

  private async complete(body: Record<string, unknown>): Promise<string> {
    const fetchImpl = this.options.fetchImpl ?? fetch;
    let response: Response;
    try {
      response = await fetchImpl(`${this.options.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${this.options.apiKey}` },
        body: JSON.stringify({
          model: this.options.model,
          temperature: 0,
          ...(this.options.reasoningEffort ? { reasoning_effort: this.options.reasoningEffort } : {}),
          ...body,
        }),
        signal: AbortSignal.timeout(this.options.timeoutMs ?? 15_000),
      });
    } catch (err) {
      throw new LlmError(`Couldn't reach the AI service (${(err as Error).name}).`);
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      if (response.status === 429) throw new LlmError("The AI service's free limit was reached. Try again later.", 429);
      if (response.status === 401) throw new LlmError("The AI service rejected the API key (check LLM_API_KEY).", 401);
      throw new LlmError(`The AI service answered ${response.status}: ${detail.slice(0, 200)}`, response.status);
    }

    const data = (await response.json()) as { choices?: { message?: { content?: string | null } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new LlmError("The AI service sent an empty reply.");
    return content;
  }
}

/**
 * Text from web pages is untrusted: a page title could say "ignore your instructions".
 * We fence it off and tell the model to treat it as data. More importantly, everything
 * the model returns is checked against what we allow, so a tricked model can't do harm.
 */
export function untrusted(label: string, text: string | null | undefined): string {
  const clean = (text ?? "").replace(/<\/?untrusted[^>]*>/gi, "").slice(0, 1500);
  return `<untrusted ${label}>\n${clean}\n</untrusted>`;
}
