import { Check, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Field, inputClass } from "@/components/save/LinkForm";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/cn";
import { pigmentNames, pigmentVar } from "@/lib/pigments";
import { useLibrary } from "@/state/LibraryContext";
import { useUi } from "@/state/UiContext";
import type { CollectionInput } from "@/types";

/**
 * Create or edit a collection: name, colour, description, and keywords that
 * help Curio suggest it. Editing also offers Delete, behind a confirmation step.
 */
export function CollectionDialog() {
  const { collectionDialog, setCollectionDialog, showToast } = useUi();
  const { collections, createCollection, updateCollection, deleteCollection } = useLibrary();
  const navigate = useNavigate();

  const editing = collectionDialog?.mode === "edit" ? collections.find((c) => c.id === collectionDialog.id) : undefined;

  const [form, setForm] = useState<CollectionInput>(emptyForm(collections.length));
  const [keywordText, setKeywordText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Fill the form each time the dialog opens
  useEffect(() => {
    if (!collectionDialog) return;
    const start = editing
      ? { name: editing.name, description: editing.description, color: editing.color, keywords: editing.keywords }
      : emptyForm(collections.length);
    setForm(start);
    setKeywordText(start.keywords.join(", "));
    setError(null);
    setConfirmingDelete(false);
    // Deliberately runs only when the dialog opens, not on every collections change
  }, [collectionDialog]);

  const close = () => setCollectionDialog(null);
  const linkCount = editing?.linkCount ?? 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const input = { ...form, keywords: keywordText.split(",").map((k) => k.trim()).filter(Boolean) };
    try {
      if (editing) {
        await updateCollection(editing.id, input);
        showToast("Collection updated");
      } else {
        const created = await createCollection(input);
        showToast(`Created ${created.name}`);
        navigate(`/collections/${created.id}`);
      }
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the collection.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!editing) return;
    setBusy(true);
    try {
      await deleteCollection(editing.id);
      close();
      navigate("/collections");
      showToast(`Deleted ${editing.name}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't delete the collection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={collectionDialog !== null} onClose={close} label={editing ? `Edit ${editing.name}` : "New collection"}>
      <form onSubmit={handleSubmit} className="px-5 pb-7 pt-7 sm:px-8 sm:pb-8">
        <h2 className="headline text-[30px]">{editing ? "Edit collection" : "New collection"}</h2>

        <div className="mt-6 space-y-5">
          <Field label="Name" htmlFor="collection-name">
            <input
              id="collection-name"
              required
              maxLength={60}
              autoFocus={!editing}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Recipes, Python, Places to go…"
              className={inputClass}
            />
          </Field>

          <fieldset>
            <legend className="mb-2 text-[13.5px] font-bold">Colour</legend>
            <div className="flex flex-wrap gap-2.5">
              {pigmentNames.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setForm({ ...form, color: p })}
                  aria-label={p}
                  aria-pressed={form.color === p}
                  style={{ backgroundColor: pigmentVar[p] }}
                  className={cn(
                    "grid size-10 place-items-center rounded-full border-[2.5px] border-ink",
                    form.color === p && "shadow-[3px_3px_0_#000]",
                  )}
                >
                  {form.color === p && <Check size={18} strokeWidth={3} />}
                </button>
              ))}
            </div>
          </fieldset>

          <Field label="Description" htmlFor="collection-description">
            <input
              id="collection-description"
              maxLength={280}
              value={form.description ?? ""}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional"
              className={inputClass}
            />
          </Field>

          <Field
            label="Keywords"
            htmlFor="collection-keywords"
            hint="Separate with commas. When a link mentions one of these, Curio suggests this collection."
          >
            <input
              id="collection-keywords"
              value={keywordText}
              onChange={(e) => setKeywordText(e.target.value)}
              placeholder="e.g. bake, oven, dessert"
              className={inputClass}
            />
          </Field>
        </div>

        {error && (
          <p role="alert" className="brutal-sm mt-5 rounded-[8px] bg-brick px-3 py-2 text-[14px] font-semibold">
            {error}
          </p>
        )}

        {confirmingDelete && editing ? (
          <div role="alertdialog" aria-label="Confirm delete" className="brutal mt-6 rounded-[10px] bg-rose p-4">
            <p className="text-[15px] font-bold">Delete “{editing.name}”?</p>
            <p className="mt-1 text-[14px]">
              {linkCount === 0
                ? "It has no links."
                : `Its ${linkCount === 1 ? "link" : `${linkCount} links`} will move to Unsorted. Nothing else is deleted.`}
            </p>
            <div className="mt-4 flex gap-3">
              <button type="button" disabled={busy} onClick={handleDelete} className="brutal pressable h-11 rounded-[10px] bg-ink px-4 text-[14.5px] font-bold text-sheet">
                Delete collection
              </button>
              <button type="button" onClick={() => setConfirmingDelete(false)} className="h-11 rounded-[10px] px-4 text-[14.5px] font-bold">
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-7 flex flex-wrap items-center justify-end gap-3">
            {editing && (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="mr-auto inline-flex h-12 items-center gap-2 rounded-[10px] px-2 text-[15px] font-bold underline-offset-4 hover:underline"
              >
                <Trash2 size={17} strokeWidth={2.5} />
                Delete
              </button>
            )}
            <button type="button" onClick={close} className="h-12 rounded-[10px] px-4 text-[15px] font-bold underline-offset-4 hover:underline">
              Cancel
            </button>
            <button type="submit" disabled={busy || !form.name.trim()} className="brutal pressable h-12 rounded-[10px] bg-marigold px-6 text-[15px] font-bold disabled:opacity-60">
              {busy ? "Saving…" : editing ? "Save changes" : "Create collection"}
            </button>
          </div>
        )}
      </form>
    </Sheet>
  );
}

/** New collections cycle through the colours so they start out different */
function emptyForm(existingCount: number): CollectionInput {
  return { name: "", description: null, color: pigmentNames[existingCount % pigmentNames.length], keywords: [] };
}
