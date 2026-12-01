/**
 * When you share something to Curio from another Android app, Android opens
 *   /share?title=...&text=...&url=...
 * (as set up in public/manifest.webmanifest). Apps fill these in differently:
 *   Chrome:    url = "https://example.com/page", title = the page title
 *   YouTube:   text = "https://youtu.be/abc123"  (no url at all)
 *   Instagram, X and others: text = "Look at this! https://..."  (a sentence with a link in it)
 * So we look for the first web address anywhere, url first.
 */
export function findSharedUrl(params: URLSearchParams): string | null {
  for (const key of ["url", "text", "title"]) {
    const value = params.get(key);
    if (!value) continue;
    const match = /https?:\/\/[^\s<>"']+/i.exec(value);
    // Strip punctuation that ends the sentence rather than the link: "see https://x.com/a)."
    if (match) return match[0].replace(/[.,;:!?)\]}'"]+$/, "");
  }
  return null;
}
