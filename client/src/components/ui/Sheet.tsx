import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A modal panel built on the native <dialog> element.
 * The browser gives us focus trapping, Escape-to-close and a backdrop for free.
 * On phones it docks to the bottom like a sheet; on larger screens it centres.
 */
export function Sheet({
  open,
  onClose,
  label,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      // Clicking the backdrop (the dialog element itself, outside the panel) closes it.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cn(
        "m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-[16px] border-[2.5px] border-b-0 border-ink bg-sheet p-0 text-ink",
        "sm:m-auto sm:max-h-[88dvh] sm:w-[min(40rem,calc(100%-3rem))] sm:rounded-[16px] sm:border-b-[2.5px] sm:shadow-[8px_8px_0_#000]",
        "open:animate-rise",
        className,
      )}
    >
      <div className="max-h-[inherit] overflow-y-auto overscroll-contain">
        <button
          type="button"
          onClick={onClose}
          className="brutal-sm pressable-sm absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-sheet"
          aria-label="Close"
        >
          <X size={20} strokeWidth={2.5} />
        </button>
        {open && children}
      </div>
    </dialog>
  );
}
