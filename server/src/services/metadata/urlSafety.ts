import ipaddr from "ipaddr.js";
import { HttpError } from "../../utils/httpError.js";

/**
 * SSRF protection, part 1: deciding what we're willing to fetch.
 *
 * SSRF = Server-Side Request Forgery. Our server will fetch any URL a user
 * pastes. Without checks, someone could paste http://localhost:5432 or
 * http://169.254.169.254/ (the "metadata" address cloud servers use for their
 * secret credentials) and make OUR server reach places only it can reach.
 *
 * So: only http(s), only normal ports, no passwords in URLs, and, most
 * importantly, the address the name points to must be on the public internet.
 */

export const MAX_URL_LENGTH = 2048;

/** Parse and normalise what the user typed. Adds https:// if they left it off. */
export function parseUserUrl(input: string): URL {
  const trimmed = input.trim();
  if (!trimmed) throw HttpError.badRequest("Paste a web address.", "invalid_url");
  if (trimmed.length > MAX_URL_LENGTH) throw HttpError.badRequest("That address is too long.", "invalid_url");

  const withProtocol = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let url: URL;
  try {
    url = new URL(withProtocol);
  } catch {
    throw HttpError.badRequest("That doesn't look like a web address.", "invalid_url");
  }

  assertSafeUrlShape(url);
  url.hash = ""; // #fragments never reach the server; drop them so duplicates match
  return url;
}

/** Checks that don't need the network: protocol, credentials, port, obvious local names. */
export function assertSafeUrlShape(url: URL): void {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw HttpError.badRequest("Only http and https links can be saved.", "invalid_url");
  }
  if (url.username || url.password) {
    throw HttpError.badRequest("Links with a username or password in them can't be saved.", "invalid_url");
  }
  if (url.port && url.port !== "80" && url.port !== "443") {
    throw HttpError.badRequest("Links to unusual ports can't be previewed.", "blocked_url");
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host.includes(".") || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw HttpError.badRequest("That address isn't on the public internet.", "blocked_url");
  }

  // If the hostname IS an IP address (like http://10.0.0.1), check it right away:
  // no DNS lookup will happen for it later.
  const literal = stripBrackets(host);
  if (ipaddr.isValid(literal) && !isPublicAddress(literal)) {
    throw HttpError.badRequest("That address isn't on the public internet.", "blocked_url");
  }
}

/**
 * True only for normal public ("unicast") addresses.
 * ipaddr.js knows the reserved ranges: loopback 127.0.0.0/8, private 10/8,
 * 172.16/12, 192.168/16, link-local 169.254/16, carrier NAT 100.64/10,
 * IPv6 ::1, fc00::/7, fe80::/10, multicast, and so on.
 */
export function isPublicAddress(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  let parsed = ipaddr.parse(address);

  // "::ffff:127.0.0.1" is IPv4 dressed up as IPv6. Unwrap it before checking.
  if (parsed.kind() === "ipv6" && (parsed as ipaddr.IPv6).isIPv4MappedAddress()) {
    parsed = (parsed as ipaddr.IPv6).toIPv4Address();
  }
  return parsed.range() === "unicast";
}

function stripBrackets(host: string): string {
  return host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
}
