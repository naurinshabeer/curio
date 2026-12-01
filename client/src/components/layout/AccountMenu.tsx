import { Archive, LogOut } from "lucide-react";
import { Link as RouterLink } from "react-router";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/state/AuthContext";

/** The round initial in the top bar. Opens a small menu with who you are and Log out. */
export function AccountMenu() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close when clicking anywhere else, or pressing Escape
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;
  const name = (user.user_metadata?.display_name as string | undefined) || user.email || "You";

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account"
        className="brutal-sm pressable-sm grid size-11 place-items-center rounded-full bg-rose text-[17px] font-extrabold"
      >
        {name.charAt(0).toUpperCase()}
      </button>

      {open && (
        <div role="menu" className="brutal absolute right-0 top-[calc(100%+10px)] z-40 w-64 rounded-[12px] bg-sheet p-2">
          <div className="px-3 py-2">
            <p className="truncate text-[15px] font-extrabold">{name}</p>
            {user.email && name !== user.email && <p className="truncate text-[13px] text-muted">{user.email}</p>}
          </div>
          <RouterLink
            to="/archived"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex h-11 w-full items-center gap-2.5 rounded-[8px] px-3 text-[15px] font-bold hover:bg-paper"
          >
            <Archive size={18} strokeWidth={2.5} />
            Archived links
          </RouterLink>
          <button
            type="button"
            role="menuitem"
            onClick={() => void signOut()}
            className="flex h-11 w-full items-center gap-2.5 rounded-[8px] px-3 text-left text-[15px] font-bold hover:bg-paper"
          >
            <LogOut size={18} strokeWidth={2.5} />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
