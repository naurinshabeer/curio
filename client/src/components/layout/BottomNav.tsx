import { FolderOpen, LayoutGrid, MessageCircleQuestion, Plus, Shuffle } from "lucide-react";
import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { cn } from "@/lib/cn";
import { useSurprise } from "@/hooks/useSurprise";
import { useUi } from "@/state/UiContext";

/** Phone navigation: thumb-reachable, with Save as the centre action. */
export function BottomNav() {
  const { setSaveOpen } = useUi();
  const surprise = useSurprise();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t-[2.5px] border-ink bg-sheet pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto grid h-[68px] max-w-md grid-cols-5 items-center">
        <Tab to="/" end icon={<LayoutGrid size={21} strokeWidth={2.5} />} label="Library" />
        <Tab to="/collections" icon={<FolderOpen size={21} strokeWidth={2.5} />} label="Collections" />
        <button type="button" onClick={() => setSaveOpen(true)} className="grid place-items-center" aria-label="Save a link">
          <span className="brutal pressable -mt-7 grid size-14 place-items-center rounded-[14px] bg-marigold">
            <Plus size={28} strokeWidth={3} />
          </span>
        </button>
        <Tab to="/ask" icon={<MessageCircleQuestion size={21} strokeWidth={2.5} />} label="Ask" />
        <button type="button" onClick={() => void surprise()} className="flex flex-col items-center gap-0.5 text-[11px] font-bold">
          <span className="rounded-[8px] border-2 border-transparent px-3 py-0.5">
            <Shuffle size={21} strokeWidth={2.5} />
          </span>
          Surprise
        </button>
      </div>
    </nav>
  );
}

function Tab({ to, end, icon, label }: { to: string; end?: boolean; icon: ReactNode; label: string }) {
  return (
    <NavLink to={to} end={end} className="flex flex-col items-center gap-0.5 text-[11px] font-bold">
      {({ isActive }) => (
        <>
          <span className={cn("rounded-[8px] border-2 px-3 py-0.5", isActive ? "border-ink bg-plum" : "border-transparent")}>
            {icon}
          </span>
          {label}
        </>
      )}
    </NavLink>
  );
}
