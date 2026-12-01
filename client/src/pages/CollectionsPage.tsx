import { FolderPlus } from "lucide-react";
import { Link as RouterLink } from "react-router";
import { IndexTab } from "@/components/library/IndexTab";
import { pigmentVar } from "@/lib/pigments";
import { useLibrary } from "@/state/LibraryContext";
import { useUi } from "@/state/UiContext";
import type { Collection } from "@/types";

export function CollectionsPage() {
  const { collectionsStatus, collections } = useLibrary();
  const { setCollectionDialog } = useUi();

  return (
    <>
      <div className="mb-8 px-1 sm:mb-10">
        <h1 className="headline text-[40px] sm:text-[64px]">Collections</h1>
        <p className="mt-3 max-w-[55ch] text-[15.5px] font-medium text-ink-soft">Your drawers. Curio suggests one when you save, and you can always move things.</p>
      </div>

      {collectionsStatus === "loading" && <p className="py-10 text-center text-[15px] font-bold">Loading…</p>}

      <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 md:grid-cols-3 xl:grid-cols-4">
        {collections.map((c) => (
          <CollectionTile
            key={c.id}
            collection={c}
          />
        ))}

        <button
          type="button"
          onClick={() => setCollectionDialog({ mode: "create" })}
          className="mt-7 flex min-h-48 flex-col items-center justify-center gap-2 rounded-(--radius-card) border-[2.5px] border-dashed border-ink text-[14px] font-bold hover:bg-sheet/60"
        >
          <FolderPlus size={24} strokeWidth={2.25} />
          New collection
        </button>
      </div>
    </>
  );
}

function CollectionTile({ collection }: { collection: Collection }) {
  const tint = pigmentVar[collection.color];
  // Counts and images come from the server (collection_summaries in Postgres)
  const images = collection.previewImages ?? [];
  const count = collection.linkCount ?? 0;

  return (
    <RouterLink to={`/collections/${collection.id}`} className="group block rounded-(--radius-card) transition-transform duration-[90ms] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-[3px] active:translate-y-[3px]">
      <IndexTab color={tint} className="relative z-[1] -mb-[2.5px] ml-3 h-8 px-3 text-[13.5px] font-extrabold">
        {collection.name}
      </IndexTab>
      <div className="brutal overflow-hidden rounded-(--radius-card) bg-sheet transition-shadow duration-[90ms] group-hover:shadow-[6px_6px_0_#000] group-active:shadow-none">
        <div
          className="grid aspect-[4/3] grid-cols-[2fr_1fr] grid-rows-2 gap-[2.5px] border-b-[2.5px] border-ink bg-ink"
          style={images.length === 0 ? { backgroundColor: tint } : undefined}
        >
          {images.length === 0 ? (
            <span className="headline col-span-2 row-span-2 grid place-items-center text-[88px] text-ink/20">
              {collection.name.charAt(0)}
            </span>
          ) : (
            images.map((src, i) => (
              <img
                key={src + i}
                src={src}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                className={i === 0 ? "row-span-2 h-full w-full object-cover" : "h-full w-full object-cover"}
                style={images.length === 1 ? { gridColumn: "span 2" } : undefined}
              />
            ))
          )}
          {/* Two images leave one empty cell: fill it with the collection colour */}
          {images.length === 2 && <span aria-hidden style={{ backgroundColor: tint }} />}
        </div>
        <div className="px-4 pb-4 pt-3">
          <p className="text-[13px] font-extrabold">{count === 1 ? "1 link" : `${count} links`}</p>
          {collection.description && <p className="mt-1 line-clamp-2 text-[14px] leading-[1.45] text-ink-soft">{collection.description}</p>}
        </div>
      </div>
    </RouterLink>
  );
}
