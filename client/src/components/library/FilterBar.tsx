import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { contentTypeMeta } from "@/lib/contentTypes";
import type { Sort } from "@/state/LibraryContext";
import type { ContentType } from "@/types";

/** Type filter chips and the sort menu, under the collection tabs. */
export function FilterBar({
  type,
  onTypeChange,
  sort,
  onSortChange,
  searching,
}: {
  type: ContentType | undefined;
  onTypeChange: (type: ContentType | undefined) => void;
  sort: Sort;
  onSortChange: (sort: Sort) => void;
  searching: boolean;
}) {
  const types = Object.entries(contentTypeMeta) as [ContentType, (typeof contentTypeMeta)[ContentType]][];

  return (
    <div className="flex items-center gap-3 pt-4">
      <div className="-ml-3 flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-1 pl-3 [scrollbar-width:none] sm:ml-0 sm:pl-0" role="group" aria-label="Filter by type">
        <TypeChip active={!type} onClick={() => onTypeChange(undefined)}>
          All types
        </TypeChip>
        {types.map(([key, meta]) => {
          const Icon = meta.icon;
          return (
            <TypeChip key={key} active={type === key} onClick={() => onTypeChange(type === key ? undefined : key)}>
              <Icon size={14} strokeWidth={2.5} />
              {meta.label}
            </TypeChip>
          );
        })}
      </div>

      <label className="shrink-0">
        <span className="sr-only">Sort</span>
        <select
          value={sort}
          onChange={(e) => onSortChange(e.target.value as Sort)}
          className="brutal-sm h-9 cursor-pointer rounded-[8px] bg-sheet px-2.5 text-[13.5px] font-bold outline-none"
        >
          {searching && <option value="relevance">Best match</option>}
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </label>
    </div>
  );
}

function TypeChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink px-3 text-[13px] font-bold",
        active ? "bg-ink text-sheet" : "bg-sheet/60 hover:bg-sheet",
      )}
    >
      {children}
    </button>
  );
}
