import { useLibrary } from "@/state/LibraryContext";
import { useUi } from "@/state/UiContext";

/**
 * Returns a function that opens a random, preferably forgotten, link.
 * The server picks it (Postgres: pick_surprise), so it works however big the library is.
 */
export function useSurprise() {
  const { pickSurprise } = useLibrary();
  const { openLink, showToast } = useUi();

  return async (excludeId?: string) => {
    try {
      const link = await pickSurprise(excludeId);
      if (link) openLink(link.id, { surprise: true });
      else showToast(excludeId ? "That was the only one!" : "Save a few links first, then try again.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn’t pick one right now.");
    }
  };
}
