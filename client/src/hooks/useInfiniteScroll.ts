import { useEffect, useRef } from "react";

/**
 * Calls `onReachEnd` when the returned element scrolls into view.
 * Put that element after the last card: when it appears, load the next page.
 * IntersectionObserver is a browser feature that watches visibility cheaply (no scroll events).
 */
export function useInfiniteScroll(onReachEnd: () => void, enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const callback = useRef(onReachEnd);
  callback.current = onReachEnd;

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && callback.current(),
      { rootMargin: "600px" }, // start loading a bit before the bottom is actually reached
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled]);

  return ref;
}
