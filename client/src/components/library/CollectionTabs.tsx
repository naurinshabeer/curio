import { NavLink } from "react-router";
import { pigmentVar } from "@/lib/pigments";
import { useLibrary } from "@/state/LibraryContext";
import { IndexTab } from "./IndexTab";

/**
 * The filter row, drawn as the tabbed dividers of an archive drawer.
 * Inactive tabs are white; the active one fills with its colour and stands taller.
 */
export function CollectionTabs() {
  const { collections } = useLibrary();

  return (
    <nav aria-label="Collections" className="relative -mx-3 sm:mx-0">
      <div className="flex items-end gap-1.5 overflow-x-auto px-3 [scrollbar-width:none] sm:px-0">
        <TabLink to="/" end label="Everything" color="var(--color-marigold)" />
        <TabLink to="/favourites" label="Favourites" color="var(--color-rose)" />
        {collections.map((c) => (
          <TabLink key={c.id} to={`/collections/${c.id}`} label={c.name} color={pigmentVar[c.color]} />
        ))}
        <TabLink to="/unsorted" label="Unsorted" color="var(--color-slate)" />
      </div>
      <div className="h-[2.5px] bg-ink" />
    </nav>
  );
}

function TabLink({ to, end, label, color }: { to: string; end?: boolean; label: string; color: string }) {
  return (
    <NavLink to={to} end={end} className="shrink-0 rounded-t-[8px]">
      {({ isActive }) => (
        <IndexTab
          color={color}
          filled={isActive}
          className={isActive ? "h-10 px-4 text-[14px] font-extrabold" : "h-8 px-3 text-[13px] hover:h-9"}
        >
          {label}
        </IndexTab>
      )}
    </NavLink>
  );
}
