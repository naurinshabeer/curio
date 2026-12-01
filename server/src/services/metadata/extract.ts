import * as cheerio from "cheerio";
import type { ContentType } from "../../types/models.js";
import { detectContentType } from "./contentType.js";

/**
 * Reading a web page's "about me" information.
 *
 * Most sites describe themselves in <meta> tags inside <head>, for when they're
 * shared on social media. We look in this order and take the first that exists:
 *   1. Open Graph (Facebook's standard):  <meta property="og:title" content="...">
 *   2. Twitter cards:                    <meta name="twitter:title" content="...">
 *   3. Plain HTML:                       <title>...</title>, <meta name="description">
 * Plus JSON-LD: a <script type="application/ld+json"> block of structured data
 * that tells search engines "this page is a Recipe / Article / Video".
 */

export interface PageMetadata {
  url: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  thumbnailWidth: number | null;
  thumbnailHeight: number | null;
  domain: string;
  siteName: string | null;
  contentType: ContentType;
}

/**
 * Everything we read lives in <head>, except two things that some sites put in the
 * body: JSON-LD blocks and the first <h1>. Parsing a whole 1.5 MB page into a tree
 * takes ~180 ms on a full CPU core (seconds on a small free server); parsing just
 * these pieces takes ~1 ms. A quick text search finds them without building the tree.
 */
export function relevantHtml(html: string): string {
  const headEnd = html.search(/<\/head\s*>/i);
  if (headEnd === -1) return html; // no clear <head>: unusual page, parse it all
  const body = html.slice(headEnd);
  const jsonLd = body.match(/<script[^>]*application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi) ?? [];
  const h1 = /<h1[\s>][\s\S]*?<\/h1>/i.exec(body)?.[0] ?? "";
  return `${html.slice(0, headEnd)}${jsonLd.join("\n")}</head><body>${h1}</body></html>`;
}

export function extractMetadata(html: string, pageUrl: URL): PageMetadata {
  const $ = cheerio.load(relevantHtml(html));

  // Read a <meta> tag by property= or name= (sites use both, inconsistently)
  const meta = (...keys: string[]): string | null => {
    for (const key of keys) {
      const value = $(`meta[property="${key}"], meta[name="${key}"]`).first().attr("content");
      const cleaned = clean(value);
      if (cleaned) return cleaned;
    }
    return null;
  };

  const jsonLdTypes = readJsonLdTypes($);
  const canonical = absoluteUrl($('link[rel="canonical"]').attr("href"), pageUrl);
  const finalUrl = canonical && sameSite(canonical, pageUrl) ? canonical : pageUrl;

  const title =
    meta("og:title", "twitter:title") ?? clean($("title").first().text()) ?? clean($("h1").first().text()) ?? domainOf(finalUrl);

  const image = absoluteUrl(meta("og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src"), pageUrl);

  return {
    url: finalUrl.toString(),
    title: truncate(title, 300),
    description: truncateOrNull(meta("og:description", "twitter:description", "description"), 1000),
    thumbnailUrl: image && /^https?:/.test(image.protocol) ? image.toString() : null,
    thumbnailWidth: toInt(meta("og:image:width")),
    thumbnailHeight: toInt(meta("og:image:height")),
    domain: domainOf(finalUrl),
    siteName: truncateOrNull(meta("og:site_name", "application-name"), 120),
    contentType: detectContentType({
      domain: domainOf(finalUrl),
      ogType: meta("og:type"),
      jsonLdTypes,
    }),
  };
}

/** Collect every @type mentioned in the page's JSON-LD blocks, e.g. ["Recipe", "WebPage"]. */
function readJsonLdTypes($: cheerio.CheerioAPI): string[] {
  const types = new Set<string>();
  const visit = (node: unknown, depth = 0): void => {
    if (!node || typeof node !== "object" || depth > 4) return;
    if (Array.isArray(node)) return node.forEach((n) => visit(n, depth + 1));
    const record = node as Record<string, unknown>;
    const t = record["@type"];
    if (typeof t === "string") types.add(t);
    if (Array.isArray(t)) t.forEach((x) => typeof x === "string" && types.add(x));
    if (record["@graph"]) visit(record["@graph"], depth + 1);
  };

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      visit(JSON.parse($(el).text()));
    } catch {
      // Lots of sites publish broken JSON-LD. Ignore it rather than failing the whole preview.
    }
  });
  return [...types];
}

/** The site's name for display: "www.bbc.co.uk" -> "bbc.co.uk" */
export function domainOf(url: URL): string {
  return url.hostname.replace(/^www\./, "");
}

function absoluteUrl(value: string | null | undefined, base: URL): URL | null {
  if (!value) return null;
  try {
    return new URL(value, base); // handles "/images/a.jpg" and "//cdn.site.com/a.jpg"
  } catch {
    return null;
  }
}

function sameSite(a: URL, b: URL): boolean {
  return domainOf(a) === domainOf(b);
}

/** Collapse whitespace and decode leftovers; empty strings become null. */
function clean(value: string | null | undefined): string | null {
  const text = value?.replace(/\s+/g, " ").trim();
  return text ? text : null;
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function truncateOrNull(text: string | null, max: number): string | null {
  return text ? truncate(text, max) : null;
}

function toInt(value: string | null): number | null {
  const n = value ? Number.parseInt(value, 10) : NaN;
  return Number.isFinite(n) && n > 0 && n < 20_000 ? n : null;
}
