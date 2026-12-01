/**
 * YouTube's pages are huge and sometimes hide their metadata from bots,
 * but YouTube publishes a predictable thumbnail address for every video.
 * If we can read the video id from the link, we can always show a thumbnail.
 */
export function youTubeVideoId(url: URL): string | null {
  const host = url.hostname.replace(/^(www\.|m\.)/, "");
  if (host === "youtu.be") return validId(url.pathname.slice(1));
  if (host === "youtube.com") {
    if (url.pathname === "/watch") return validId(url.searchParams.get("v"));
    const match = /^\/(shorts|embed|live)\/([^/?#]+)/.exec(url.pathname);
    if (match) return validId(match[2]);
  }
  return null;
}

export function youTubeThumbnail(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

function validId(id: string | null | undefined): string | null {
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}
