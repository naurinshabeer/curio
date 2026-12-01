import { supabase } from "./supabase";

/**
 * The one function the frontend uses to talk to the Express API.
 * It attaches the logged-in user's access token, sends/receives JSON,
 * and turns error responses into an ApiError with the server's message.
 */

const BASE_URL = import.meta.env.VITE_API_URL ?? "";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * On a free hosting plan the server falls asleep when nobody uses it, and waking
 * takes up to a minute. If a request is this slow, the app says so (see UiContext)
 * instead of looking frozen.
 */
export const SLOW_SERVER_EVENT = "curio:slow-server";
const SLOW_AFTER_MS = 4000;

export async function api<T>(
  path: string,
  // slowNotice: false for requests that are slow on purpose (AI answers, embedding batches)
  options: { method?: string; body?: unknown; slowNotice?: boolean } = {},
): Promise<T> {
  // getSession() returns the current session, refreshing the token first if it has expired.
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const slowTimer =
    options.slowNotice === false ? undefined : window.setTimeout(() => window.dispatchEvent(new Event(SLOW_SERVER_EVENT)), SLOW_AFTER_MS);

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/api${path}`, {
      method: options.method ?? "GET",
      headers: {
        ...(options.body !== undefined && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "network_error", "Can't reach the Curio server. Check your connection and try again.");
  } finally {
    window.clearTimeout(slowTimer);
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    let message: string = payload?.error?.message ?? `Request failed (${response.status})`;
    // Validation errors list which fields were wrong; show the first one to make debugging easier
    const issue = payload?.error?.issues?.[0];
    if (issue) message += ` (${issue.path || "body"}: ${issue.message})`;
    throw new ApiError(response.status, payload?.error?.code ?? "http_error", message);
  }

  return payload as T;
}
