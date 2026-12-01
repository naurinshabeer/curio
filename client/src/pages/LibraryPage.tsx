import { Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { CollectionTabs } from "@/components/library/CollectionTabs";
import { FilterBar } from "@/components/library/FilterBar";
import { MasonryGrid } from "@/components/library/MasonryGrid";
import { useDebounced } from "@/hooks/useDebounced";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { contentTypeMeta } from "@/lib/contentTypes";
import { savedLabel } from "@/lib/format";
import { useLibrary, type Scope, type Sort } from "@/state/LibraryContext";
import { useUi } from "@/state/UiContext";
import type { ContentType } from "@/types";

export type LibraryScope = Scope;

/**
 * The home page and every filtered view of it (a collection, Favourites, Archived...).
 *
 * What's shown is described by "feed parameters": scope + search + type + sort.
 * Type and sort live in the URL (?type=video&sort=oldest), so Back, Refresh and
 * bookmarks keep them. Whenever the parameters change, we ask the server for page 1.
 */
export function LibraryPage({ scope }: { scope: LibraryScope }) {
  const { collectionId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { feed, loadFeed, loadMore, refreshFeed, collectionById, addExamples } = useLibrary();
  const { query, setSaveOpen, setCollectionDialog } = useUi();

  const collection = scope === "collection" ? collectionById(collectionId ?? null) : undefined;
  const q = useDebounced(query.trim(), 250);
  const type = parseType(searchParams.get("type"));
  const requestedSort = (searchParams.get("sort") as Sort | null) ?? (q ? "relevance" : "newest");
  const sort: Sort = requestedSort === "relevance" && !q ? "newest" : requestedSort;

  // Fetch page 1 whenever what we're looking at changes
  useEffect(() => {
    loadFeed({ scope, collectionId, q, type, sort });
  }, [loadFeed, scope, collectionId, q, type, sort]);

  const sentinel = useInfiniteScroll(loadMore, feed.status === "ready" && feed.nextOffset !== null);

  function setParam(key: string, value: string | undefined) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  }

  const heading = {
    all: "Everything",
    favourites: "Favourites",
    unsorted: "Unsorted",
    archived: "Archived",
    collection: collection?.name ?? "Collection",
  }[scope];
  const subheading = {
    all: null,
    favourites: "The things you keep coming back to.",
    unsorted: "Links that aren’t in a collection yet.",
    archived: "Hidden from your library, but not deleted. Open one to move it back.",
    collection: collection?.description ?? null,
  }[scope];

  const filtered = Boolean(q || type);
  const countLabel = q ? `${feed.total} ${feed.total === 1 ? "result" : "results"} for “${q}”` : savedLabel(feed.total);
  const libraryIsEmpty = scope === "all" && !filtered && feed.status === "ready" && feed.total === 0;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-1 px-1 sm:mb-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="headline text-[40px] sm:text-[64px]">{heading}</h1>
            {collection && (
              <button
                type="button"
                onClick={() => setCollectionDialog({ mode: "edit", id: collection.id })}
                className="brutal-sm pressable-sm inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-sheet px-3 text-[14px] font-bold"
              >
                <Pencil size={16} strokeWidth={2.5} />
                Edit
              </button>
            )}
          </div>
          {subheading && <p className="mt-3 max-w-[55ch] text-[15.5px] font-medium text-ink-soft">{subheading}</p>}
        </div>
        {feed.status !== "loading" && !libraryIsEmpty && feed.status !== "error" && (
          <p className="brutal-sm mb-1 max-w-full rotate-2 truncate rounded-full bg-lagoon px-3 py-1 text-[13px] font-bold" aria-live="polite">
            {countLabel}
          </p>
        )}
      </div>

      <CollectionTabs />
      {!libraryIsEmpty && (
        <FilterBar
          type={type}
          onTypeChange={(t) => setParam("type", t)}
          sort={sort}
          onSortChange={(s) => setParam("sort", s)}
          searching={Boolean(q)}
        />
      )}

      <div className="pt-6 sm:pt-8">
        {feed.status === "error" && feed.items.length === 0 ? (
          <Notice title="Couldn’t load your library" body={feed.error ?? ""} action="Try again" onAction={refreshFeed} />
        ) : feed.status === "loading" && feed.items.length === 0 ? (
          <p className="py-20 text-center text-[15px] font-bold" aria-busy="true">
            {q ? "Searching…" : "Loading your library…"}
          </p>
        ) : libraryIsEmpty ? (
          <EmptyLibrary onSave={() => setSaveOpen(true)} onExamples={addExamples} />
        ) : feed.items.length > 0 ? (
          <>
            <div className={feed.status === "loading" ? "opacity-60 transition-opacity" : undefined}>
              <MasonryGrid links={feed.items} />
            </div>
            <div ref={sentinel} aria-hidden className="h-px" />
            {feed.status === "loading-more" && <p className="py-8 text-center text-[14px] font-bold">Loading more…</p>}
            {feed.status === "error" && (
              <p className="py-8 text-center text-[14px] font-bold">
                {feed.error}{" "}
                <button type="button" onClick={loadMore} className="underline underline-offset-4">
                  Try again
                </button>
              </p>
            )}
            {feed.nextOffset === null && feed.items.length > 12 && (
              <p className="py-10 text-center text-[13.5px] font-semibold text-muted">That’s everything.</p>
            )}
          </>
        ) : (
          <div className="brutal mx-auto max-w-sm rounded-[12px] bg-sheet px-6 py-10 text-center">
            <p className="headline text-[24px] leading-tight">
              {q ? `Nothing matches “${q}”` : type ? `No ${contentTypeMeta[type].label.toLowerCase()}s here` : "Nothing here yet"}
            </p>
            <p className="mt-3 text-[15px] text-ink-soft">
              {filtered ? "Try a different word, or remove the filter." : "Save a link and it will show up here."}
            </p>
            {type && (
              <button type="button" onClick={() => setParam("type", undefined)} className="brutal pressable mt-6 h-12 rounded-[10px] bg-marigold px-5 text-[15px] font-bold">
                Show all types
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function parseType(value: string | null): ContentType | undefined {
  return value && value in contentTypeMeta ? (value as ContentType) : undefined;
}

function Notice({ title, body, action, onAction }: { title: string; body: string; action: string; onAction: () => void }) {
  return (
    <div role="alert" className="brutal mx-auto max-w-md rounded-[12px] bg-sheet px-6 py-8 text-center">
      <p className="headline text-[24px] leading-tight">{title}</p>
      <p className="mt-3 text-[15px] text-ink-soft">{body}</p>
      <button type="button" onClick={onAction} className="brutal pressable mt-6 h-12 rounded-[10px] bg-marigold px-5 text-[15px] font-bold">
        {action}
      </button>
    </div>
  );
}

/** First visit: nothing saved yet. */
function EmptyLibrary({ onSave, onExamples }: { onSave: () => void; onExamples: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="brutal mx-auto max-w-lg rounded-[14px] bg-sheet px-6 py-10 text-center sm:px-10">
      <p className="headline text-[30px] leading-tight">Your library is empty</p>
      <p className="mx-auto mt-3 max-w-[38ch] text-[15.5px] text-ink-soft">
        Save the first thing you find interesting, or fill Curio with examples to see how it works.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onSave} className="brutal pressable h-12 rounded-[10px] bg-marigold px-5 text-[15px] font-bold">
          Save a link
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await onExamples();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Couldn’t add examples.");
              setBusy(false);
            }
          }}
          className="brutal pressable h-12 rounded-[10px] bg-sheet px-5 text-[15px] font-bold disabled:opacity-60"
        >
          {busy ? "Adding…" : "Add example links"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-4 text-[14px] font-semibold">
          {error}
        </p>
      )}
    </div>
  );
}
