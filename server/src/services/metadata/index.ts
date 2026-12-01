import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "../../utils/httpError.js";
import type { StepTimer } from "../../utils/timing.js";
import { detectContentType } from "./contentType.js";
import { domainOf, extractMetadata, type PageMetadata } from "./extract.js";
import { fetchHtml } from "./safeFetch.js";
import { parseUserUrl } from "./urlSafety.js";
import { youTubeThumbnail, youTubeVideoId } from "./youtube.js";

/**
 * The whole "paste a link -> get a preview" pipeline:
 *   parse + validate -> fetch safely -> read the metadata -> patch known sites
 *   -> check for duplicates
 *
 * Suggesting a collection is a separate request (POST /api/categorise) that the app
 * makes right after this one. It can involve the AI model or an LLM call, and you
 * shouldn't have to wait for that just to see the preview.
 *
 * Some sites block automated requests or time out. That's normal, so instead of
 * failing we return a bare-bones preview plus a `warning`, and the user fills in the rest.
 */

export interface LinkPreview {
  metadata: PageMetadata;
  warning: string | null; // shown to the user when we couldn't read the page
  alreadySaved: { id: string; createdAt: string } | null;
}

/** Errors that mean "don't save this at all" rather than "couldn't read it" */
const HARD_FAILURES = new Set(["invalid_url", "blocked_url"]);

export async function getLinkPreview(rawUrl: string, db: SupabaseClient, timer?: StepTimer): Promise<LinkPreview> {
  const url = parseUserUrl(rawUrl); // throws a 400 for unsafe or malformed URLs

  let metadata: PageMetadata;
  let warning: string | null = null;

  try {
    const page = await fetchHtml(url);
    timer?.mark("fetch");
    metadata = extractMetadata(page.html, page.finalUrl);
    timer?.mark("parse");
  } catch (err) {
    timer?.mark("fetch-failed");
    if (err instanceof HttpError && HARD_FAILURES.has(err.code)) throw err;
    metadata = fallbackMetadata(url);
    warning = `${err instanceof HttpError ? err.message : "Couldn't read that page."} You can fill in the details yourself.`;
  }

  // YouTube: guarantee a thumbnail even if the page hid its metadata from us
  const videoId = youTubeVideoId(url);
  if (videoId) {
    metadata.thumbnailUrl ??= youTubeThumbnail(videoId);
    metadata.contentType = "video";
    if (warning) warning = null; // the id-based thumbnail is good enough
  }

  const alreadySaved = await findExisting(db, [url.toString(), metadata.url]);
  timer?.mark("db");
  return { metadata, warning, alreadySaved };
}

/** What we know from the URL alone. */
function fallbackMetadata(url: URL): PageMetadata {
  const domain = domainOf(url);
  return {
    url: url.toString(),
    title: domain,
    description: null,
    thumbnailUrl: null,
    thumbnailWidth: null,
    thumbnailHeight: null,
    domain,
    siteName: null,
    contentType: detectContentType({ domain, ogType: null, jsonLdTypes: [] }),
  };
}

async function findExisting(db: SupabaseClient, urls: string[]) {
  const { data } = await db
    .from("links")
    .select("id, created_at")
    .in("url", [...new Set(urls)])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? { id: data.id as string, createdAt: data.created_at as string } : null;
}
