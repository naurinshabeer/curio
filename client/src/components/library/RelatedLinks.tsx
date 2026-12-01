import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { pigmentVar } from "@/lib/pigments";
import { useLibrary } from "@/state/LibraryContext";
import { useUi } from "@/state/UiContext";
import type { Link } from "@/types";

/**
 * "You also saved...": the links closest in meaning to this one.
 * The server compares embeddings in Postgres; we just show the result.
 * Renders nothing if there are no close matches (or AI isn't set up yet).
 */
export function RelatedLinks({ linkId }: { linkId: string }) {
  const { relatedLinks, collectionById } = useLibrary();
  const { openLink } = useUi();
  const [links, setLinks] = useState<Link[] | null>(null);

  useEffect(() => {
    let cancelled = false; // if the user opens another link before this answers, ignore the old answer
    setLinks(null);
    relatedLinks(linkId)
      .then((result) => !cancelled && setLinks(result))
      .catch(() => !cancelled && setLinks([]));
    return () => {
      cancelled = true;
    };
  }, [linkId, relatedLinks]);

  if (!links || links.length === 0) return null;

  return (
    <section className="mt-8 border-t-[2.5px] border-ink pt-5" aria-label="Related links">
      <h3 className="flex items-center gap-1.5 text-[15px] font-extrabold">
        <Sparkles size={16} strokeWidth={2.5} />
        You also saved
      </h3>
      <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {links.map((l) => {
          const collection = collectionById(l.collectionId);
          return (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => openLink(l.id)}
                className="brutal-sm pressable-sm flex w-full items-center gap-3 rounded-[10px] bg-sheet p-2 text-left"
              >
                <span
                  className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[7px] border-2 border-ink text-[18px] font-extrabold"
                  style={{ backgroundColor: collection ? pigmentVar[collection.color] : "var(--color-slate)" }}
                >
                  {l.thumbnailUrl ? (
                    <img src={l.thumbnailUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
                  ) : (
                    l.domain.charAt(0).toUpperCase()
                  )}
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-[13.5px] font-bold leading-snug">{l.title}</span>
                  <span className="block truncate text-[12px] text-muted">{l.domain}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
