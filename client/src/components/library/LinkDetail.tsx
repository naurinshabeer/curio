import { Archive, ArchiveRestore, ArrowUpRight, Heart, Pencil, Shuffle, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LinkForm } from "@/components/save/LinkForm";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/cn";
import { contentTypeMeta } from "@/lib/contentTypes";
import { timeAgo } from "@/lib/format";
import { pigmentVar } from "@/lib/pigments";
import { useSurprise } from "@/hooks/useSurprise";
import { useLibrary } from "@/state/LibraryContext";
import { useUi } from "@/state/UiContext";
import type { Link, NewLink } from "@/types";
import { CardCover } from "./CardCover";
import { IndexTab } from "./IndexTab";
import { RelatedLinks } from "./RelatedLinks";

type Mode = "view" | "edit" | "confirm-delete";

/** One saved link: read it, edit it, move it, archive it, delete it. */
export function LinkDetail() {
  const { openLinkId, openedBySurprise, closeLink, showToast } = useUi();
  const { getLink, collectionById, toggleFavourite, markOpened, updateLink, deleteLink } = useLibrary();
  const surprise = useSurprise();
  const link = getLink(openLinkId);

  const [mode, setMode] = useState<Mode>("view");
  const [draft, setDraft] = useState<NewLink | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Every time a different link opens, start in view mode
  useEffect(() => {
    setMode("view");
    setError(null);
  }, [openLinkId]);

  if (!link) return <Sheet open={false} onClose={closeLink} label="Link details">{null}</Sheet>;

  const collection = collectionById(link.collectionId);
  const tint = collection ? pigmentVar[collection.color] : "var(--color-slate)";

  function startEditing(l: Link) {
    setDraft(toDraft(l));
    setError(null);
    setMode("edit");
  }

  async function saveEdits(e: FormEvent) {
    e.preventDefault();
    if (!draft || !link) return;
    setBusy(true);
    setError(null);
    try {
      // Send only what the edit form can change
      await updateLink(link.id, {
        title: draft.title,
        description: draft.description,
        notes: draft.notes,
        collectionId: draft.collectionId,
        contentType: draft.contentType,
      });
      setMode("view");
      showToast("Changes saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save your changes.");
    } finally {
      setBusy(false);
    }
  }

  async function setArchived(archived: boolean) {
    if (!link) return;
    const id = link.id;
    closeLink();
    try {
      await updateLink(id, { isArchived: archived });
      showToast(archived ? "Archived" : "Moved back to your library", {
        label: "Undo",
        onClick: () => void updateLink(id, { isArchived: !archived }).catch(() => {}),
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't do that.");
    }
  }

  async function confirmDelete() {
    if (!link) return;
    setBusy(true);
    try {
      await deleteLink(link.id);
      closeLink();
      showToast("Deleted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't delete it.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open onClose={closeLink} label={link.title}>
      {mode === "edit" && draft ? (
        <form onSubmit={saveEdits} className="px-5 pb-7 pt-7 sm:px-8 sm:pb-8">
          <h2 className="headline text-[28px]">Edit link</h2>
          <p className="mt-2 truncate text-[13.5px] font-semibold text-muted">{link.url}</p>
          <div className="mt-6">
            <LinkForm value={draft} onChange={setDraft} allowImageRemoval={false} />
          </div>
          {error && <ErrorNote>{error}</ErrorNote>}
          <div className="mt-7 flex justify-end gap-3">
            <button type="button" onClick={() => setMode("view")} className="h-12 rounded-[10px] px-5 text-[15px] font-bold underline-offset-4 hover:underline">
              Cancel
            </button>
            <button type="submit" disabled={busy || !draft.title.trim()} className="brutal pressable h-12 rounded-[10px] bg-marigold px-6 text-[15px] font-bold disabled:opacity-60">
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      ) : (
        <article>
          <CardCover link={link} tint={tint} large />

          <div className="px-5 pb-6 pt-5 sm:px-7 sm:pb-7">
            {openedBySurprise && (
              <div className="brutal-sm mb-4 flex -rotate-1 items-center justify-between gap-3 rounded-[10px] bg-plum px-3.5 py-2.5">
                <p className="text-[14px] font-bold">
                  Rediscovered! You saved this {timeAgo(link.createdAt)}
                  {link.lastOpenedAt ? "" : " and haven’t opened it since"}.
                </p>
                <button
                  type="button"
                  onClick={() => void surprise(link.id)}
                  className="brutal-sm pressable-sm inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[8px] bg-sheet px-3 text-[13.5px] font-bold"
                >
                  <Shuffle size={15} strokeWidth={2.5} />
                  Show another
                </button>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <IndexTab color={tint} className="rounded-[8px] border-b-[2.5px]">
                {collection?.name ?? "Unsorted"}
              </IndexTab>
              {link.isArchived && (
                <span className="inline-flex h-7 items-center rounded-[8px] border-[2.5px] border-dashed border-ink px-2.5 text-[12px] font-bold">
                  Archived
                </span>
              )}
            </div>

            <h2 className="headline mt-4 text-[28px] leading-[1.02] text-pretty sm:text-[34px]">{link.title}</h2>

            <p className="mt-3 text-[13px] font-semibold text-muted">
              {contentTypeMeta[link.contentType].label} from {link.siteName ?? link.domain}, saved {timeAgo(link.createdAt)}
            </p>

            {link.description && <p className="mt-4 max-w-[60ch] text-[15.5px] leading-[1.6] text-ink-soft">{link.description}</p>}

            {link.notes && (
              <div className="brutal-sm mt-5 -rotate-[0.6deg] rounded-[6px] bg-marigold px-4 py-3">
                <p className="text-[12px] font-extrabold">Your note</p>
                <p className="mt-1 whitespace-pre-line text-[14.5px] leading-[1.55]">{link.notes}</p>
              </div>
            )}

            {mode === "confirm-delete" ? (
              <div role="alertdialog" aria-label="Confirm delete" className="brutal mt-7 rounded-[10px] bg-rose p-4">
                <p className="text-[15px] font-bold">Delete this link for good?</p>
                <p className="mt-1 text-[14px]">This can’t be undone. To hide it without losing it, archive it instead.</p>
                {error && <ErrorNote>{error}</ErrorNote>}
                <div className="mt-4 flex flex-wrap gap-3">
                  <button type="button" disabled={busy} onClick={confirmDelete} className="brutal pressable h-11 rounded-[10px] bg-ink px-4 text-[14.5px] font-bold text-sheet">
                    Delete link
                  </button>
                  <button type="button" onClick={() => setMode("view")} className="h-11 rounded-[10px] px-4 text-[14.5px] font-bold">
                    Keep it
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => markOpened(link.id)}
                  className="brutal pressable inline-flex h-12 items-center gap-2 rounded-[10px] bg-ink px-5 text-[15px] font-bold text-sheet"
                >
                  Visit {link.domain}
                  <ArrowUpRight size={18} strokeWidth={2.5} />
                </a>
                <button
                  type="button"
                  onClick={() => toggleFavourite(link.id)}
                  aria-pressed={link.isFavourite}
                  className={cn("brutal pressable inline-flex h-12 items-center gap-2 rounded-[10px] px-4 text-[15px] font-bold", link.isFavourite ? "bg-rose" : "bg-sheet")}
                >
                  <Heart size={18} strokeWidth={2.5} className={link.isFavourite ? "fill-brick" : ""} />
                  {link.isFavourite ? "Favourited" : "Favourite"}
                </button>

                <div className="flex gap-2 sm:ml-auto">
                  <IconButton label="Edit" onClick={() => startEditing(link)}>
                    <Pencil size={18} strokeWidth={2.25} />
                  </IconButton>
                  <IconButton label={link.isArchived ? "Unarchive" : "Archive"} onClick={() => setArchived(!link.isArchived)}>
                    {link.isArchived ? <ArchiveRestore size={18} strokeWidth={2.25} /> : <Archive size={18} strokeWidth={2.25} />}
                  </IconButton>
                  <IconButton label="Delete" onClick={() => setMode("confirm-delete")}>
                    <Trash2 size={18} strokeWidth={2.25} />
                  </IconButton>
                </div>
              </div>
            )}

            {mode === "view" && <RelatedLinks linkId={link.id} />}
          </div>
        </article>
      )}
    </Sheet>
  );
}

function toDraft(l: Link): NewLink {
  return {
    url: l.url,
    title: l.title,
    description: l.description,
    thumbnailUrl: l.thumbnailUrl,
    thumbnailWidth: null,
    thumbnailHeight: null,
    domain: l.domain,
    siteName: l.siteName,
    contentType: l.contentType,
    collectionId: l.collectionId,
    notes: l.notes,
  };
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="brutal-sm pressable-sm grid size-12 place-items-center rounded-[10px] bg-sheet">
      {children}
    </button>
  );
}

function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="brutal-sm mt-4 rounded-[8px] bg-brick px-3 py-2 text-[14px] font-semibold">
      {children}
    </p>
  );
}
