import { useRef } from "react";
import { useColumnCount } from "@/hooks/useColumnCount";
import type { Link } from "@/types";
import { LinkCard } from "./LinkCard";

/**
 * Pinterest-style masonry.
 *
 * Why not CSS `columns`? CSS columns fill top-to-bottom, so the newest links
 * would all stack in the first column. Instead we walk the links newest-first
 * and drop each one into whichever column is currently shortest. The newest
 * items end up across the top row, and the columns stay roughly even.
 *
 * We can't know a card's real height before it renders, so we estimate it
 * (cards with images are taller; long titles add lines). Good enough for v1.
 */
function estimateHeight(link: Link): number {
  const cover = link.thumbnailUrl ? 230 : 140;
  const titleLines = Math.ceil(link.title.length / 28);
  const descLines = link.description ? Math.min(3, Math.ceil(link.description.length / 34)) : 0;
  return cover + 70 + titleLines * 22 + descLines * 20;
}

export function MasonryGrid({ links }: { links: Link[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const columnCount = useColumnCount(ref, 250, 5);

  const columns: Link[][] = Array.from({ length: columnCount }, () => []);
  const heights = new Array<number>(columnCount).fill(0);
  for (const link of links) {
    const shortest = heights.indexOf(Math.min(...heights));
    columns[shortest].push(link);
    heights[shortest] += estimateHeight(link);
  }

  return (
    <div ref={ref} className="flex items-start gap-3.5 sm:gap-6">
      {columns.map((column, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col gap-6 sm:gap-8">
          {column.map((link) => (
            <LinkCard key={link.id} link={link} />
          ))}
        </div>
      ))}
    </div>
  );
}
