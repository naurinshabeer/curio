import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useUi } from "@/state/UiContext";

/**
 * Links saved before an AI feature existed need catching up: an embedding
 * (search by meaning) and, with a language model set up, AI search keywords.
 * When the app opens, this asks the server how many are missing and works
 * through them in small batches, showing progress. Usually it finds nothing to do.
 */
export function AiBackfill() {
  const { showToast } = useUi();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  useEffect(() => {
    let stopped = false;
    (async () => {
      try {
        const status = await api<{ enabled: boolean; remaining: number }>("/ai/status");
        if (!status.enabled || status.remaining === 0) return;
        const total = status.remaining;
        let done = 0;
        let left = total;
        setProgress({ done, total });
        while (!stopped) {
          const batch = await api<{ processed: number; remaining: number }>("/ai/backfill", { method: "POST", slowNotice: false });
          done += batch.processed;
          left = batch.remaining;
          setProgress({ done: Math.min(done, total), total });
          // processed 0 = paused (e.g. the AI provider's free limit); it carries on next time the app opens
          if (batch.remaining === 0 || batch.processed === 0) break;
        }
        if (!stopped && left === 0) showToast("Smart search is ready");
      } catch {
        // Not set up yet (migration 0003 not run, or the model can't load). Keyword search still works.
      } finally {
        if (!stopped) setProgress(null);
      }
    })();
    return () => {
      stopped = true;
    };
  }, [showToast]);

  if (!progress) return null;
  return (
    <div
      role="status"
      className="brutal-sm fixed left-4 top-20 z-40 flex items-center gap-2 rounded-full bg-plum px-3.5 py-1.5 text-[13px] font-bold md:left-auto md:right-8"
    >
      <Sparkles size={14} strokeWidth={2.5} className="animate-pulse" />
      Teaching Curio what your links are about… {progress.done}/{progress.total}
    </div>
  );
}
