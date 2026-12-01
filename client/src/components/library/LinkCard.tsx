import { ArrowUpRight, Heart, Sparkles } from "lucide-react";
import { contentTypeMeta } from "@/lib/contentTypes";
import { pigmentVar } from "@/lib/pigments";
import { useLibrary } from "@/state/LibraryContext";
import { useUi } from "@/state/UiContext";
import type { Link } from "@/types";
import { CardCover } from "./CardCover";
import { IndexTab } from "./IndexTab";

export function LinkCard({ link }: { link: Link }) {
  const { collectionById, markOpened } = useLibrary();
  const { openLink } = useUi();
  const collection = collectionById(link.collectionId);
  const tint = collection ? pigmentVar[collection.color] : "var(--color-slate)";
  const type = contentTypeMeta[link.contentType];
  const TypeIcon = type.icon;

  return (
    // The tab and the card body move together when pressed.
    <article className="group relative transition-transform duration-[90ms] ease-out hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-[3px] active:translate-y-[3px]">
      <IndexTab color={tint} className="relative z-[1] -mb-[2.5px] ml-3">
        {collection?.name ?? "Unsorted"}
      </IndexTab>

      <div className="brutal relative overflow-hidden rounded-(--radius-card) bg-sheet transition-shadow duration-[90ms] group-hover:shadow-[6px_6px_0_#000] group-active:shadow-none">
        {/* The whole card opens the detail view. The button covers the card via
            an ::after overlay so it stays one accessible, keyboard-friendly control. */}
        <button
          type="button"
          onClick={() => openLink(link.id)}
          className="block w-full text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          aria-label={`Open details for ${link.title}`}
        >
          <CardCover link={link} tint={tint} />
        </button>

        <div className="@container px-4 pb-3.5 pt-3.5">
          {link.matchedBy === "meaning" && (
            <p
              className="mb-2 inline-flex items-center gap-1 rounded-full border-2 border-ink bg-plum px-2 py-0.5 text-[11.5px] font-bold"
              title="Found by meaning: it doesn't contain your search words, but it's about something similar"
            >
              <Sparkles size={12} strokeWidth={2.5} />
              Similar
            </p>
          )}
          <h3 className="text-[17px] font-extrabold leading-[1.2] text-ink [font-stretch:110%] text-pretty">{link.title}</h3>
          {link.description && (
            <p className="mt-1.5 line-clamp-3 text-[13.5px] leading-[1.45] text-ink-soft">{link.description}</p>
          )}

          <div className="mt-3 flex items-center gap-2 text-[12px] font-semibold text-ink">
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-ink bg-paper px-2 py-0.5">
              <TypeIcon size={13} strokeWidth={2.25} />
              {type.label}
            </span>
            <span className="hidden truncate text-muted @[230px]:inline">{link.domain}</span>
            {link.isFavourite && (
              <Heart size={15} strokeWidth={2.5} className="shrink-0 fill-brick text-ink" aria-label="Favourite" />
            )}
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => markOpened(link.id)}
              className="brutal-sm pressable-sm relative z-10 ml-auto grid size-8 shrink-0 place-items-center rounded-full bg-marigold"
              aria-label={`Visit ${link.domain}`}
              title={`Visit ${link.domain}`}
            >
              <ArrowUpRight size={17} strokeWidth={2.5} />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
