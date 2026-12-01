import type { ContentType } from "../../types/models.js";

/**
 * Guess what kind of thing a link is, using simple rules checked in order of reliability:
 *   1. JSON-LD @type (the site told search engines exactly what it is)
 *   2. Well-known domains (youtube.com is video, reddit.com is discussion)
 *   3. og:type ("video.other", "article")
 *   4. Otherwise: "website"
 */

const DOMAIN_TYPES: Record<string, ContentType> = {
  "youtube.com": "video",
  "m.youtube.com": "video",
  "youtu.be": "video",
  "vimeo.com": "video",
  "twitch.tv": "video",
  "tiktok.com": "video",
  "reddit.com": "discussion",
  "old.reddit.com": "discussion",
  "news.ycombinator.com": "discussion",
  "stackoverflow.com": "discussion",
  "quora.com": "discussion",
  "pinterest.com": "image",
  "in.pinterest.com": "image",
  "unsplash.com": "image",
  "flickr.com": "image",
  "dribbble.com": "image",
  "behance.net": "image",
  "medium.com": "article",
  "substack.com": "article",
  "dev.to": "article",
  "github.com": "tool",
  "npmjs.com": "tool",
};

const JSON_LD_TYPES: Record<string, ContentType> = {
  Recipe: "recipe",
  VideoObject: "video",
  Movie: "video",
  Article: "article",
  NewsArticle: "article",
  BlogPosting: "article",
  ScholarlyArticle: "article",
  TechArticle: "article",
  DiscussionForumPosting: "discussion",
  QAPage: "discussion",
  ImageObject: "image",
  Photograph: "image",
  SoftwareApplication: "tool",
  WebApplication: "tool",
};

export function detectContentType(input: { domain: string; ogType: string | null; jsonLdTypes: string[] }): ContentType {
  // 1. JSON-LD. Check specific types before generic ones like "WebPage"
  for (const type of input.jsonLdTypes) {
    const match = JSON_LD_TYPES[type];
    if (match) return match;
  }

  // 2. Known domains, including subdomains (e.g. "someone.substack.com")
  const domain = input.domain.toLowerCase();
  for (const [known, type] of Object.entries(DOMAIN_TYPES)) {
    if (domain === known || domain.endsWith(`.${known}`)) return type;
  }

  // 3. Open Graph type
  const og = input.ogType?.toLowerCase() ?? "";
  if (og.startsWith("video")) return "video";
  if (og === "article") return "article";

  return "website";
}
