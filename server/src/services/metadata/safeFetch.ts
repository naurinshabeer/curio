import { lookup as dnsLookup } from "node:dns";
import { Agent, fetch, type Dispatcher } from "undici";
import { HttpError } from "../../utils/httpError.js";
import { assertSafeUrlShape, isPublicAddress } from "./urlSafety.js";

/**
 * SSRF protection, part 2: actually fetching, safely.
 *
 * The sneaky attack ("DNS rebinding"): evil.com answers our safety check with
 * a public IP, then answers the *real* connection with 127.0.0.1.
 * The fix: check the IP inside the same DNS lookup the connection uses.
 * undici (the HTTP library behind Node's fetch) lets us replace that lookup,
 * so every connection, including each redirect, is checked at the moment it connects.
 */

const TIMEOUT_MS = 8_000;
const MAX_BYTES = 1_500_000; // metadata is near the top of the page; 1.5 MB is plenty
const MAX_REDIRECTS = 4;
const USER_AGENT = "Mozilla/5.0 (compatible; CurioBot/0.1; personal link previews)";

type AddressCheck = (address: string) => boolean;

/** A connection pool whose DNS lookup refuses non-public addresses. */
export function createGuardedAgent(isAllowed: AddressCheck = isPublicAddress): Agent {
  return new Agent({
    connect: {
      lookup(hostname, options, callback) {
        dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
          if (err) return callback(err, "", 4);
          const list = Array.isArray(addresses) ? addresses : [];
          const blocked = list.find((a) => !isAllowed(a.address));
          if (list.length === 0 || blocked) {
            return callback(new BlockedAddressError(hostname), "", 4);
          }
          // Hand back the addresses we just approved, so the connection can only use those.
          if (options.all) return callback(null, list as never, 4);
          callback(null, list[0].address, list[0].family);
        });
      },
    },
    headersTimeout: TIMEOUT_MS,
    bodyTimeout: TIMEOUT_MS,
  });
}

class BlockedAddressError extends Error {
  constructor(hostname: string) {
    super(`${hostname} resolves to a non-public address`);
    this.name = "BlockedAddressError";
  }
}

const defaultAgent = createGuardedAgent();

export interface FetchedPage {
  finalUrl: URL; // after redirects
  html: string;
}

export interface SafeFetchOptions {
  dispatcher?: Dispatcher; // tests pass their own agent
  checkUrl?: (url: URL) => void; // tests can relax the URL-shape check for a local server
}

/** Fetch an HTML page with all the guards. Throws HttpError with a friendly message on failure. */
export async function fetchHtml(startUrl: URL, options: SafeFetchOptions = {}): Promise<FetchedPage> {
  const dispatcher = options.dispatcher ?? defaultAgent;
  const checkUrl = options.checkUrl ?? assertSafeUrlShape;
  const signal = AbortSignal.timeout(TIMEOUT_MS); // one deadline for the whole chain of redirects

  let url = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    checkUrl(url);

    let response;
    try {
      response = await fetch(url, {
        dispatcher,
        signal,
        redirect: "manual", // we follow redirects ourselves so each one gets checked
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "accept-language": "en;q=0.9,*;q=0.5",
        },
      });
    } catch (err) {
      throw translateFetchError(err);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location) throw HttpError.badRequest("The site redirected without saying where.", "fetch_failed");
      url = new URL(location, url); // Location can be relative
      continue;
    }

    if (!response.ok) {
      await response.body?.cancel();
      throw HttpError.badRequest(`The site answered with an error (${response.status}).`, "fetch_failed");
    }

    const type = response.headers.get("content-type") ?? "";
    if (!/text\/html|application\/xhtml\+xml/i.test(type)) {
      await response.body?.cancel();
      throw HttpError.badRequest("That link isn't a web page, so there's nothing to preview.", "not_html");
    }

    return { finalUrl: url, html: await readLimited(response.body, MAX_BYTES) };
  }

  throw HttpError.badRequest("The site redirected too many times.", "fetch_failed");
}

/** Read the body as text, stopping after `limit` bytes instead of downloading everything. */
async function readLimited(body: ReadableStream<Uint8Array> | null, limit: number): Promise<string> {
  if (!body) return "";
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: false });
  let received = 0;
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    text += decoder.decode(value, { stream: true });
    if (received >= limit) {
      await reader.cancel(); // stop downloading; the metadata is near the top anyway
      break;
    }
  }
  return text + decoder.decode();
}

function translateFetchError(err: unknown): HttpError {
  const e = err as { name?: string; cause?: { name?: string; code?: string } };
  if (e?.cause?.name === "BlockedAddressError") {
    return HttpError.badRequest("That address isn't on the public internet.", "blocked_url");
  }
  if (e?.name === "TimeoutError" || e?.name === "AbortError") {
    return HttpError.badRequest("The site took too long to answer.", "fetch_timeout");
  }
  if (e?.cause?.code === "ENOTFOUND") {
    return HttpError.badRequest("That website doesn't seem to exist.", "fetch_failed");
  }
  return HttpError.badRequest("Couldn't reach that website.", "fetch_failed");
}
