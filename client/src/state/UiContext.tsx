import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SLOW_SERVER_EVENT } from "@/lib/api";

/**
 * UI state shared across pages: which link is open in the detail view,
 * which dialogs are open, the search text, and the toast message.
 */

export interface ToastMessage {
  message: string;
  action?: { label: string; onClick: () => void }; // e.g. Undo
}

/** The collection dialog is either closed, creating a new one, or editing one by id */
export type CollectionDialogState = null | { mode: "create" } | { mode: "edit"; id: string };

interface UiValue {
  openLinkId: string | null;
  openedBySurprise: boolean; // the detail view shows "Show another" when Surprise me opened it
  openLink: (id: string, options?: { surprise?: boolean }) => void;
  closeLink: () => void;
  saveOpen: boolean;
  setSaveOpen: (open: boolean) => void;
  /** Open the Save dialog with a link already filled in (used by sharing from other apps) */
  startSave: (url: string) => void;
  sharedUrl: string | null; // the link startSave was given; the dialog reads it once, then clears it
  clearSharedUrl: () => void;
  collectionDialog: CollectionDialogState;
  setCollectionDialog: (state: CollectionDialogState) => void;
  query: string;
  setQuery: (q: string) => void;
  toast: ToastMessage | null;
  showToast: (message: string, action?: ToastMessage["action"]) => void;
  hideToast: () => void;
}

const UiContext = createContext<UiValue | null>(null);

export function UiProvider({ children }: { children: ReactNode }) {
  const [openLinkId, setOpenLinkId] = useState<string | null>(null);
  const [openedBySurprise, setOpenedBySurprise] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [sharedUrl, setSharedUrl] = useState<string | null>(null);
  const startSave = useCallback((url: string) => {
    setSharedUrl(url);
    setSaveOpen(true);
  }, []);
  const clearSharedUrl = useCallback(() => setSharedUrl(null), []);
  const [collectionDialog, setCollectionDialog] = useState<CollectionDialogState>(null);
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const hideToast = useCallback(() => {
    window.clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  // A short message at the bottom of the screen that disappears by itself.
  // Toasts with an action (Undo) stay a little longer so there's time to press it.
  const showToast = useCallback((message: string, action?: ToastMessage["action"]) => {
    window.clearTimeout(toastTimer.current);
    setToast({ message, action });
    toastTimer.current = window.setTimeout(() => setToast(null), action ? 6000 : 3500);
  }, []);

  // A request is taking long: the free server is probably waking up. Say so, at most once a minute.
  const lastSlowNotice = useRef(0);
  useEffect(() => {
    const onSlow = () => {
      if (Date.now() - lastSlowNotice.current < 60_000) return;
      lastSlowNotice.current = Date.now();
      showToast("Waking up the server. On the free plan this can take up to a minute.");
    };
    window.addEventListener(SLOW_SERVER_EVENT, onSlow);
    return () => window.removeEventListener(SLOW_SERVER_EVENT, onSlow);
  }, [showToast]);

  const value = useMemo(
    () => ({
      openLinkId,
      openedBySurprise,
      openLink: (id: string, options?: { surprise?: boolean }) => {
        setOpenLinkId(id);
        setOpenedBySurprise(Boolean(options?.surprise));
      },
      closeLink: () => setOpenLinkId(null),
      saveOpen,
      setSaveOpen,
      startSave,
      sharedUrl,
      clearSharedUrl,
      collectionDialog,
      setCollectionDialog,
      query,
      setQuery,
      toast,
      showToast,
      hideToast,
    }),
    [openLinkId, openedBySurprise, saveOpen, sharedUrl, startSave, clearSharedUrl, collectionDialog, query, toast, showToast, hideToast],
  );

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi(): UiValue {
  const value = useContext(UiContext);
  if (!value) throw new Error("useUi must be used inside <UiProvider>");
  return value;
}
