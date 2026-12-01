import { useUi } from "@/state/UiContext";

/**
 * The little confirmation that pops up after an action ("Saved to Food").
 * It can carry one action, like Undo. aria-live makes screen readers announce it.
 */
export function Toast() {
  const { toast, hideToast } = useUi();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-8">
      {toast && (
        <div role="status" className="brutal pointer-events-auto flex animate-rise items-center gap-4 rounded-[10px] bg-ink py-2 pl-4 pr-2 text-sheet">
          <span className="py-1 text-[15px] font-bold">{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.onClick();
                hideToast();
              }}
              className="h-9 rounded-[8px] bg-marigold px-3 text-[14px] font-extrabold text-ink"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
