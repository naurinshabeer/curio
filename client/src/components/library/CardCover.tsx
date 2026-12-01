import { useState } from "react";
import type { Link } from "@/types";

/**
 * The visual top of a card. Uses the page's preview image when there is one.
 * When there isn't (or it fails to load) we draw a poster-style cover from the
 * site name in the collection's colour, so imageless links still look intentional.
 */
export function CardCover({ link, tint, large = false }: { link: Link; tint: string; large?: boolean }) {
  const [failed, setFailed] = useState(false);

  if (link.thumbnailUrl && !failed) {
    return (
      <img
        src={link.thumbnailUrl}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        decoding="async"
        onError={() => setFailed(true)}
        className="block h-auto w-full border-b-[2.5px] border-ink bg-slate object-cover"
      />
    );
  }

  const name = (link.siteName ?? link.domain).replace(/^www\./, "");
  return (
    <div
      aria-hidden
      className={
        "relative flex items-end overflow-hidden border-b-[2.5px] border-ink " + (large ? "h-56 p-6" : "h-36 p-4")
      }
      style={{ backgroundColor: tint }}
    >
      <span
        className="headline pointer-events-none absolute -right-2 -top-4 select-none text-ink/15"
        style={{ fontSize: large ? "15rem" : "9rem" }}
      >
        {name.charAt(0).toUpperCase()}
      </span>
      <span className={"headline relative break-words " + (large ? "text-[34px]" : "text-[22px]")}>{name}</span>
    </div>
  );
}
