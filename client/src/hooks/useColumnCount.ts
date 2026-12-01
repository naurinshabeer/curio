import { useEffect, useState, type RefObject } from "react";

/**
 * Watches an element's width and returns how many masonry columns fit.
 * We measure the container (not the window) so the grid adapts wherever it's placed.
 */
export function useColumnCount(ref: RefObject<HTMLElement | null>, minColumnWidth = 240, max = 5): number {
  const [count, setCount] = useState(2);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      setCount(Math.max(2, Math.min(max, Math.floor(width / minColumnWidth))));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, minColumnWidth, max]);

  return count;
}
