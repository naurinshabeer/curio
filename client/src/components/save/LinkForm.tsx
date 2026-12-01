import { ImageOff, Plus, Sparkles } from "lucide-react";
import { useState, type ReactNode } from "react";
import { CardCover } from "@/components/library/CardCover";
import { cn } from "@/lib/cn";
import { contentTypeMeta } from "@/lib/contentTypes";
import { pigmentNames, pigmentVar } from "@/lib/pigments";
import { useLibrary } from "@/state/LibraryContext";
import type { ContentType, Link, NewLink, Suggestion } from "@/types";

/**
 * The editable fields for a link: image, title, description, collection, type, note.
 * It's a "controlled" form: the parent owns the values and passes them in;
 * every keystroke calls onChange with the updated object.
 * Used both when saving a new link and when editing one.
 */
export function LinkForm({
  value,
  onChange,
  suggestion = null,
  suggesting = false,
  allowImageRemoval = true,
}: {
  value: NewLink;
  onChange: (next: NewLink) => void;
  suggestion?: Suggestion | null;
  suggesting?: boolean; // a suggestion is on its way

  allowImageRemoval?: boolean;
}) {
  const { collections, collectionById, createCollection } = useLibrary();
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const set = <K extends keyof NewLink>(key: K, v: NewLink[K]) => onChange({ ...value, [key]: v });

  const collection = collectionById(value.collectionId);
  const tint = collection ? pigmentVar[collection.color] : "var(--color-slate)";
  const suggested = suggestion ? collectionById(suggestion.collectionId) : undefined;

  // Create a collection without leaving the form, then select it
  async function addCollection() {
    const name = newName.trim();
    if (!name) return;
    setAddError(null);
    try {
      const created = await createCollection({
        name,
        description: null,
        color: pigmentNames[collections.length % pigmentNames.length],
        keywords: [],
      });
      set("collectionId", created.id);
      setAdding(false);
      setNewName("");
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Couldn't create it.");
    }
  }

  return (
    <div className="space-y-5">
      {/* Preview image (the same cover the card will show) */}
      <div className="brutal-sm relative overflow-hidden rounded-[10px]">
        <div className="max-h-56 overflow-hidden [&>*]:border-b-0">
          <CardCover link={asPreviewLink(value)} tint={tint} />
        </div>
        {allowImageRemoval && value.thumbnailUrl && (
          <button
            type="button"
            onClick={() => onChange({ ...value, thumbnailUrl: null, thumbnailWidth: null, thumbnailHeight: null })}
            className="brutal-sm pressable-sm absolute bottom-2 right-2 inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-sheet px-2.5 text-[13px] font-bold"
          >
            <ImageOff size={15} strokeWidth={2.5} />
            Remove image
          </button>
        )}
      </div>

      <Field label="Title" htmlFor="link-title">
        <input
          id="link-title"
          required
          maxLength={300}
          value={value.title}
          onChange={(e) => set("title", e.target.value)}
          className={inputClass}
        />
      </Field>

      <Field label="Description" htmlFor="link-description">
        <textarea
          id="link-description"
          rows={3}
          maxLength={1000}
          value={value.description ?? ""}
          onChange={(e) => set("description", e.target.value)}
          className={cn(inputClass, "h-auto resize-y py-2.5 leading-[1.45]")}
        />
      </Field>

      <fieldset>
        <legend className="mb-2 text-[13.5px] font-bold">Collection</legend>
        <div className="flex flex-wrap gap-2">
          <Chip selected={value.collectionId === null} color="var(--color-slate)" onClick={() => set("collectionId", null)}>
            Unsorted
          </Chip>
          {collections.map((c) => (
            <Chip key={c.id} selected={value.collectionId === c.id} color={pigmentVar[c.color]} onClick={() => set("collectionId", c.id)}>
              {suggestion?.collectionId === c.id && <Sparkles size={14} strokeWidth={2.5} aria-label="Suggested" className="-ml-0.5 mr-1 inline" />}
              {c.name}
            </Chip>
          ))}
          {!adding && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="inline-flex h-9 items-center gap-1 rounded-full border-2 border-dashed border-ink px-3 text-[13.5px] font-bold hover:bg-paper"
            >
              <Plus size={15} strokeWidth={2.75} />
              New
            </button>
          )}
        </div>

        {adding && (
          <div className="mt-3 flex gap-2">
            <input
              autoFocus
              aria-label="New collection name"
              placeholder="Collection name"
              maxLength={60}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                // Enter would submit the whole form; here it should create the collection instead
                if (e.key === "Enter") {
                  e.preventDefault();
                  void addCollection();
                }
                if (e.key === "Escape") setAdding(false);
              }}
              className={cn(inputClass, "h-10")}
            />
            <button type="button" onClick={addCollection} className="brutal-sm pressable-sm h-10 shrink-0 rounded-[10px] bg-marigold px-3.5 text-[14px] font-bold">
              Add
            </button>
          </div>
        )}
        {addError && <p className="mt-2 text-[13px] font-semibold">{addError}</p>}

        {suggesting && !suggested && (
          <p className="mt-2.5 flex items-center gap-1.5 text-[13px] text-ink-soft" role="status">
            <Sparkles size={14} strokeWidth={2.5} className="shrink-0 animate-pulse" />
            Finding a collection…
          </p>
        )}
        {suggested && (
          <p className="mt-2.5 flex items-start gap-1.5 text-[13px] text-ink-soft">
            <Sparkles size={14} strokeWidth={2.5} className="mt-0.5 shrink-0" />
            <span>
              Suggested {suggested.name}
              {suggestion?.source === "ai" ? " by AI" : ""}
              {suggestion?.reasons.length ? `: ${suggestion.reasons.join(", ")}` : ""}.
            </span>
          </p>
        )}
      </fieldset>

      <Field label="Type" htmlFor="link-type">
        <select
          id="link-type"
          value={value.contentType}
          onChange={(e) => set("contentType", e.target.value as ContentType)}
          className={cn(inputClass, "cursor-pointer")}
        >
          {Object.entries(contentTypeMeta).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Note" htmlFor="link-notes" hint="Only you can see this.">
        <textarea
          id="link-notes"
          rows={2}
          maxLength={5000}
          placeholder="Why did you save this?"
          value={value.notes ?? ""}
          onChange={(e) => set("notes", e.target.value)}
          className={cn(inputClass, "h-auto resize-y py-2.5 leading-[1.45]")}
        />
      </Field>
    </div>
  );
}

/** CardCover expects a full Link; build a throwaway one from the form values. */
function asPreviewLink(v: NewLink): Link {
  return {
    ...v,
    id: "preview",
    isFavourite: false,
    isArchived: false,
    createdAt: "",
    updatedAt: "",
    lastOpenedAt: null,
  };
}

export const inputClass =
  "brutal-sm block h-12 w-full rounded-[10px] bg-sheet px-3.5 text-[16px] font-medium outline-none focus:bg-paper focus:shadow-[4px_4px_0_#000]";

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13.5px] font-bold">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[12.5px] text-muted">{hint}</p>}
    </div>
  );
}

function Chip({ selected, color, onClick, children }: { selected: boolean; color: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      style={selected ? { backgroundColor: color } : undefined}
      className={cn(
        "inline-flex h-9 items-center rounded-full border-2 border-ink px-3.5 text-[13.5px] font-bold transition-shadow",
        selected ? "shadow-[2px_2px_0_#000]" : "bg-sheet hover:bg-paper",
      )}
    >
      {children}
    </button>
  );
}
