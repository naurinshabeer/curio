import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Curio's signature shape: an archive-folder index tab.
 * Used on every card (showing its collection) and as the collection filter row,
 * so "colour tab = collection" reads the same everywhere.
 */
export function IndexTab({
  color,
  filled = true,
  className,
  children,
}: {
  color?: string; // a CSS colour; omitted = unsorted
  filled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      style={{ backgroundColor: filled ? (color ?? "var(--color-slate)") : "var(--color-sheet)" }}
      className={cn(
        "inline-flex h-7 max-w-[12rem] items-center truncate rounded-t-[8px] border-[2.5px] border-b-0 border-ink px-2.5 text-[12px] font-bold leading-none text-ink",
        className,
      )}
    >
      {children}
    </span>
  );
}
