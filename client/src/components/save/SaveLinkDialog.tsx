import { ArrowLeft, ClipboardPaste, Link2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { timeAgo } from "@/lib/format";
import { useLibrary } from "@/state/LibraryContext";
import { useUi } from "@/state/UiContext";
import type { LinkPreview, NewLink, Suggestion } from "@/types";
import { LinkForm } from "./LinkForm";

/**
 * Saving a link is a small "state machine": the dialog is always in exactly one step.
 *
 *   enter  --Fetch preview-->  loading  --ok-->  review  --Save-->  saving  --ok-->  (closed)
 *     ^                           |                 |
 *     +--------- error -----------+------ Back -----+
 *
 * Modelling it this way means the UI can never show two steps at once.
 *
 * The collection suggestion is fetched separately, after the preview. It can take
 * a few seconds (AI), so the details appear first and the suggestion fills in later,
 * unless you've already picked a collection yourself.
 */
type Step = "enter" | "loading" | "review" | "saving";

export function SaveLinkDialog() {
  const { saveOpen, setSaveOpen, showToast, sharedUrl, clearSharedUrl } = useUi();
  const { previewLink, suggestCollection, saveLink, collectionById } = useLibrary();

  const [step, setStep] = useState<Step>("enter");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const [draft, setDraft] = useState<NewLink | null>(null);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const pickedByUser = useRef(false); // once you choose a collection, a late suggestion won't change it
  const previewId = useRef(0); // ignore a suggestion that arrives for a link you've since changed

  function close() {
    setSaveOpen(false);
    setStep("enter");
    setUrl("");
    setError(null);
    setPreview(null);
    setDraft(null);
    setSuggestion(null);
    setSuggesting(false);
    previewId.current++;
  }

  // Shared from another app: fill in the link and fetch the preview straight away
  useEffect(() => {
    if (!saveOpen || !sharedUrl) return;
    clearSharedUrl();
    setUrl(sharedUrl);
    void loadPreview(sharedUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run when a new shared link arrives
  }, [saveOpen, sharedUrl]);

  function fetchPreview(e: FormEvent) {
    e.preventDefault();
    void loadPreview(url);
  }

  async function loadPreview(target: string) {
    setError(null);
    setStep("loading");
    const id = ++previewId.current;
    try {
      const result = await previewLink(target);
      if (id !== previewId.current) return; // closed or changed while loading
      setPreview(result);
      setDraft({ ...result.metadata, collectionId: null, notes: null });
      setSuggestion(null);
      pickedByUser.current = false;
      setStep("review");

      // Now ask for a collection, without making you wait for it
      setSuggesting(true);
      suggestCollection(result.metadata)
        .then((suggested) => {
          if (id !== previewId.current) return;
          setSuggestion(suggested);
          // Pre-select it, unless you already chose. "auto" records that Curio chose it.
          if (suggested && !pickedByUser.current) {
            setDraft((d) => (d ? { ...d, collectionId: suggested.collectionId, categorySource: "auto" } : d));
          }
        })
        .catch(() => {}) // no suggestion is fine: the link can stay unsorted
        .finally(() => id === previewId.current && setSuggesting(false));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't read that link.");
      setStep("enter");
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError(null);
    setStep("saving");
    try {
      const saved = await saveLink(draft);
      const collection = collectionById(saved.collectionId);
      close();
      showToast(collection ? `Saved to ${collection.name}` : "Saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that link.");
      setStep("review");
    }
  }

  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setUrl(text.trim());
    } catch {
      // The browser said no (permission denied). Typing or long-press paste still works.
    }
  }

  const reviewing = step === "review" || step === "saving";

  return (
    <Sheet open={saveOpen} onClose={close} label="Save a link">
      {!reviewing || !draft || !preview ? (
        <form onSubmit={fetchPreview} className="px-5 pb-7 pt-7 sm:px-8 sm:pb-8">
          <h2 className="headline text-[32px]">Save a link</h2>
          <p className="mt-3 text-[15px] text-ink-soft">Paste anything you found. Curio reads the page and fills in the details.</p>

          <label htmlFor="save-url" className="mt-6 block text-[13px] font-bold">
            Web address
          </label>
          <div className="brutal mt-2 flex items-center gap-2 rounded-[10px] bg-sheet pl-3.5 pr-1.5 focus-within:bg-paper">
            <Link2 size={20} strokeWidth={2.5} className="shrink-0" />
            <input
              id="save-url"
              type="text"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              required
              autoFocus
              placeholder="https://"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="h-13 w-full bg-transparent text-[16px] font-medium outline-none placeholder:text-muted"
            />
            {"clipboard" in navigator && "readText" in navigator.clipboard && (
              <button
                type="button"
                onClick={pasteFromClipboard}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[8px] border-2 border-ink px-2.5 text-[13px] font-bold hover:bg-marigold"
              >
                <ClipboardPaste size={15} strokeWidth={2.5} />
                Paste
              </button>
            )}
          </div>

          {error && <Notice tone="error">{error}</Notice>}

          <div className="mt-7 flex justify-end gap-3">
            <button type="button" onClick={close} className="h-12 rounded-[10px] px-5 text-[15px] font-bold underline-offset-4 hover:underline">
              Cancel
            </button>
            <button
              type="submit"
              disabled={step === "loading"}
              className="brutal pressable h-12 rounded-[10px] bg-marigold px-6 text-[15px] font-bold disabled:opacity-70"
            >
              {step === "loading" ? "Reading the page…" : "Fetch preview"}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={save} className="px-5 pb-7 pt-7 sm:px-8 sm:pb-8">
          <button
            type="button"
            onClick={() => {
              previewId.current++; // drop the pending suggestion for this link
              setSuggesting(false);
              setStep("enter");
            }}
            className="mb-3 inline-flex items-center gap-1.5 text-[14px] font-bold underline-offset-4 hover:underline"
          >
            <ArrowLeft size={16} strokeWidth={2.5} />
            Change link
          </button>
          <h2 className="headline text-[28px]">Check the details</h2>
          <p className="mt-2 truncate text-[13.5px] font-semibold text-muted">{draft.url}</p>

          {preview.alreadySaved && (
            <Notice tone="info">You already saved this {timeAgo(preview.alreadySaved.createdAt)}. Saving again adds a second copy.</Notice>
          )}
          {preview.warning && <Notice tone="info">{preview.warning}</Notice>}

          <div className="mt-6">
            <LinkForm
              value={draft}
              suggestion={suggestion}
              suggesting={suggesting}
              onChange={(next) => {
                if (next.collectionId !== draft.collectionId) pickedByUser.current = true;
                setDraft({
                  ...next,
                  // Kept the suggestion -> "auto". Picked something else -> "manual".
                  categorySource: next.collectionId && next.collectionId === suggestion?.collectionId ? "auto" : "manual",
                });
              }}
            />
          </div>

          {error && <Notice tone="error">{error}</Notice>}

          <div className="mt-7 flex justify-end gap-3">
            <button type="button" onClick={close} className="h-12 rounded-[10px] px-5 text-[15px] font-bold underline-offset-4 hover:underline">
              Cancel
            </button>
            <button
              type="submit"
              disabled={step === "saving" || !draft.title.trim()}
              className="brutal pressable h-12 rounded-[10px] bg-marigold px-6 text-[15px] font-bold disabled:opacity-70"
            >
              {step === "saving" ? "Saving…" : "Save to library"}
            </button>
          </div>
        </form>
      )}
    </Sheet>
  );
}

function Notice({ tone, children }: { tone: "info" | "error"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`brutal-sm mt-4 rounded-[8px] px-3 py-2 text-[14px] font-semibold ${tone === "error" ? "bg-brick" : "bg-marigold"}`}
    >
      {children}
    </p>
  );
}
