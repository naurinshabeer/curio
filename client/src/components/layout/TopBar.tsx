import { Plus, Search, Shuffle } from "lucide-react";
import { useEffect, useRef } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { cn } from "@/lib/cn";
import { useSurprise } from "@/hooks/useSurprise";
import { useUi } from "@/state/UiContext";
import { AccountMenu } from "./AccountMenu";

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "rounded-[8px] border-2 px-3 py-1.5 text-[14.5px] font-bold",
    isActive ? "border-ink bg-sheet shadow-[2px_2px_0_#000]" : "border-transparent hover:border-ink",
  );

export function TopBar() {
  const { query, setQuery, setSaveOpen } = useUi();
  const surprise = useSurprise();
  const navigate = useNavigate();
  const location = useLocation();
  const searchInput = useRef<HTMLInputElement>(null);

  // Press "/" anywhere (except while typing in a field) to jump to search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key !== "/" || target.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      searchInput.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b-[2.5px] border-ink bg-paper">
      <div className="mx-auto flex h-[68px] max-w-[1400px] items-center gap-3 px-4 sm:gap-5 sm:px-8">
        <NavLink
          to="/"
          aria-label="Curio home"
          className="brutal-sm pressable-sm -rotate-2 rounded-[8px] bg-marigold px-2.5 pb-1 pt-1.5"
        >
          <span className="headline text-[24px]">Curio</span>
        </NavLink>

        <nav className="hidden items-center gap-1.5 md:flex" aria-label="Main">
          <NavLink to="/" end className={navClass}>
            Library
          </NavLink>
          <NavLink to="/collections" className={navClass}>
            Collections
          </NavLink>
          <NavLink to="/ask" className={navClass}>
            Ask
          </NavLink>
        </nav>

        <form
          role="search"
          className="brutal-sm ml-auto flex h-11 min-w-0 flex-1 items-center gap-2 rounded-[10px] bg-sheet px-3 focus-within:shadow-[4px_4px_0_#000] md:max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            // Search results show in the library, so jump there from the collections overview.
            if (location.pathname === "/collections" || location.pathname === "/ask") navigate("/");
            searchInput.current?.blur(); // closes the keyboard on phones
          }}
        >
          <Search size={18} strokeWidth={2.5} className="shrink-0" />
          <input
            ref={searchInput}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              // Results show in the library, so typing on the Collections page jumps there
              if (location.pathname === "/collections" || location.pathname === "/ask") navigate("/");
            }}
            placeholder="Search your library"
            aria-label="Search your library"
            className="h-full w-full min-w-0 bg-transparent text-[15px] font-medium outline-none placeholder:text-muted"
          />
        </form>

        <div className="hidden items-center gap-3 md:flex">
          <button
            type="button"
            onClick={() => void surprise()}
            className="brutal-sm pressable-sm inline-flex h-11 items-center gap-2 rounded-[10px] bg-plum px-3.5 text-[14.5px] font-bold"
          >
            <Shuffle size={18} strokeWidth={2.5} />
            Surprise me
          </button>
          <button
            type="button"
            onClick={() => setSaveOpen(true)}
            className="brutal-sm pressable-sm inline-flex h-11 items-center gap-1.5 rounded-[10px] bg-ink pl-3 pr-4 text-[14.5px] font-bold text-sheet"
          >
            <Plus size={19} strokeWidth={3} />
            Save a link
          </button>
        </div>

        <AccountMenu />
      </div>
    </header>
  );
}
