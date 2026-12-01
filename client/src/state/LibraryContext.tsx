import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import type { AskAnswer, Collection, CollectionInput, ContentType, Link, LinkPreview, LinkUpdate, NewLink, Suggestion } from "@/types";

/**
 * One place that holds the library data and every action on it.
 *
 * Since Phase 5 the app no longer downloads every link. Instead:
 *  - `feed` is the list for the page you're looking at (search + filters + sort),
 *    fetched from the server 30 at a time as you scroll.
 *  - `collections` come with their link counts and preview images.
 *  - A small cache remembers every link we've seen, so details, undo and
 *    Surprise me work even for links that aren't in the current feed.
 *
 * Data flow: component -> useLibrary() action -> api() -> Express -> Postgres (as you, via RLS)
 */

export type Scope = "all" | "favourites" | "unsorted" | "collection" | "archived";
export type Sort = "newest" | "oldest" | "relevance";

export interface FeedParams {
  scope: Scope;
  collectionId?: string;
  q: string;
  type?: ContentType;
  sort: Sort;
}

interface Feed {
  params: FeedParams | null;
  items: Link[];
  total: number;
  nextOffset: number | null;
  status: "idle" | "loading" | "ready" | "loading-more" | "error";
  error: string | null;
}

interface LinkPage {
  links: Link[];
  total: number;
  nextOffset: number | null;
}

interface LibraryValue {
  feed: Feed;
  loadFeed: (params: FeedParams) => void;
  loadMore: () => void;
  refreshFeed: () => void;

  collections: Collection[];
  collectionsStatus: "loading" | "ready" | "error";
  collectionById: (id: string | null) => Collection | undefined;
  getLink: (id: string | null) => Link | undefined;

  previewLink: (url: string) => Promise<LinkPreview>;
  suggestCollection: (page: LinkPreview["metadata"]) => Promise<Suggestion | null>;
  saveLink: (link: NewLink) => Promise<Link>;
  updateLink: (id: string, patch: LinkUpdate) => Promise<void>;
  deleteLink: (id: string) => Promise<void>;
  toggleFavourite: (id: string) => Promise<void>;
  markOpened: (id: string) => void;
  pickSurprise: (excludeId?: string) => Promise<Link | null>;
  relatedLinks: (id: string) => Promise<Link[]>;
  ask: (question: string) => Promise<AskAnswer>;
  addExamples: () => Promise<void>;

  createCollection: (input: CollectionInput) => Promise<Collection>;
  updateCollection: (id: string, input: Partial<CollectionInput>) => Promise<Collection>;
  deleteCollection: (id: string) => Promise<void>;
}

const PAGE_SIZE = 30;
const emptyFeed: Feed = { params: null, items: [], total: 0, nextOffset: null, status: "idle", error: null };
const LibraryContext = createContext<LibraryValue | null>(null);

/** Build the URL for GET /api/links from the feed parameters */
function feedUrl(p: FeedParams, offset: number): string {
  const qs = new URLSearchParams({ sort: p.sort, limit: String(PAGE_SIZE), offset: String(offset) });
  if (p.q.trim()) qs.set("q", p.q.trim());
  if (p.type) qs.set("type", p.type);
  if (p.scope === "favourites") qs.set("favourites", "true");
  if (p.scope === "archived") qs.set("archived", "true");
  if (p.scope === "unsorted") qs.set("collection", "unsorted");
  if (p.scope === "collection" && p.collectionId) qs.set("collection", p.collectionId);
  return `/links?${qs}`;
}

/**
 * Would this link appear in this feed? Used after an edit to decide whether to
 * keep it on screen (e.g. archiving a link removes it from the normal library).
 * The search text isn't re-checked here: an edited link stays visible until the next search.
 */
function belongs(link: Link, p: FeedParams): boolean {
  if (link.isArchived !== (p.scope === "archived")) return false;
  if (p.scope === "favourites" && !link.isFavourite) return false;
  if (p.scope === "unsorted" && link.collectionId !== null) return false;
  if (p.scope === "collection" && link.collectionId !== p.collectionId) return false;
  if (p.type && link.contentType !== p.type) return false;
  return true;
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [feed, setFeed] = useState<Feed>(emptyFeed);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [collectionsStatus, setCollectionsStatus] = useState<"loading" | "ready" | "error">("loading");

  // Every link we've seen, by id. A ref (not state) because changing it shouldn't re-render anything.
  const cache = useRef(new Map<string, Link>());
  // Bumped whenever the cache changes, so components showing a cached link re-render
  const [cacheVersion, bumpCache] = useReducer((n: number) => n + 1, 0);
  const remember = (links: Link[]) => links.forEach((l) => cache.current.set(l.id, l));

  // Each feed request gets a number. If an older request finishes after a newer one
  // (fast typing in search), its result is ignored instead of overwriting the newer one.
  const requestId = useRef(0);
  const feedRef = useRef(feed);
  feedRef.current = feed;

  // ---------------------------------------------------------------- feed

  const fetchPage = useCallback(async (params: FeedParams, offset: number, append: boolean) => {
    const id = ++requestId.current;
    setFeed((f) => {
      if (append) return { ...f, status: "loading-more", error: null };
      // A different page (other tab, filter or search): clear the old cards.
      // The same page being refreshed: keep showing the cards until the new ones arrive.
      const samePage = f.params !== null && JSON.stringify(f.params) === JSON.stringify(params);
      return samePage ? { ...f, status: "loading", error: null } : { ...emptyFeed, params, status: "loading" };
    });
    try {
      const page = await api<LinkPage>(feedUrl(params, offset));
      if (id !== requestId.current) return; // a newer request has started; drop this one
      remember(page.links);
      setFeed((f) => ({
        params,
        items: append ? [...f.items, ...page.links] : page.links,
        total: page.total,
        nextOffset: page.nextOffset,
        status: "ready",
        error: null,
      }));
    } catch (err) {
      if (id !== requestId.current) return;
      setFeed((f) => ({ ...f, status: "error", error: err instanceof Error ? err.message : "Couldn't load your library." }));
    }
  }, []);

  const loadFeed = useCallback((params: FeedParams) => void fetchPage(params, 0, false), [fetchPage]);

  const loadMore = useCallback(() => {
    const f = feedRef.current;
    if (f.params && f.nextOffset !== null && f.status === "ready") void fetchPage(f.params, f.nextOffset, true);
  }, [fetchPage]);

  const refreshFeed = useCallback(() => {
    const f = feedRef.current;
    if (f.params) void fetchPage(f.params, 0, false);
  }, [fetchPage]);

  /** Put an updated link into the feed, add it, or take it out, depending on whether it still belongs. */
  const reconcile = useCallback((link: Link) => {
    cache.current.set(link.id, link);
    bumpCache();
    setFeed((f) => {
      if (!f.params) return f;
      const present = f.items.some((l) => l.id === link.id);
      const fits = belongs(link, f.params);
      if (present && fits) return { ...f, items: f.items.map((l) => (l.id === link.id ? link : l)) };
      if (present && !fits) return { ...f, items: f.items.filter((l) => l.id !== link.id), total: Math.max(0, f.total - 1) };
      if (!present && fits) {
        // Insert in date order (e.g. when Undo brings a link back)
        const items = [...f.items, link].sort((a, b) =>
          f.params?.sort === "oldest" ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt),
        );
        return { ...f, items, total: f.total + 1 };
      }
      return f;
    });
  }, []);

  const removeFromFeed = useCallback((id: string) => {
    cache.current.delete(id);
    bumpCache();
    setFeed((f) => (f.items.some((l) => l.id === id) ? { ...f, items: f.items.filter((l) => l.id !== id), total: Math.max(0, f.total - 1) } : f));
  }, []);

  // ---------------------------------------------------------- collections

  const reloadCollections = useCallback(async () => {
    try {
      const { collections } = await api<{ collections: Collection[] }>("/collections");
      setCollections(collections);
      setCollectionsStatus("ready");
    } catch {
      setCollectionsStatus("error");
    }
  }, []);

  useEffect(() => {
    void reloadCollections();
  }, [reloadCollections]);

  const collectionById = useCallback(
    (id: string | null) => (id ? collections.find((c) => c.id === id) : undefined),
    [collections],
  );

  // cacheVersion is listed on purpose: when the cache changes, getLink becomes a new function,
  // so components that read a link through it re-render with the fresh version.
  const getLink = useCallback((id: string | null) => (id ? cache.current.get(id) : undefined), [cacheVersion]);

  // ---------------------------------------------------------------- links

  // Asked separately from the preview, so the preview can show before the suggestion is ready
  const suggestCollection = useCallback(async (page: LinkPreview["metadata"]) => {
    const { url, title, description, domain, siteName, contentType } = page;
    const { suggestion } = await api<{ suggestion: Suggestion | null }>("/categorise", {
      method: "POST",
      body: { url, title, description, domain, siteName, contentType },
      slowNotice: false,
    });
    return suggestion;
  }, []);

  const previewLink = useCallback(
    (url: string) => api<LinkPreview>("/metadata", { method: "POST", body: { url }, slowNotice: false }),
    [],
  );

  const saveLink = useCallback(
    async (link: NewLink) => {
      const { link: saved } = await api<{ link: Link }>("/links", { method: "POST", body: link });
      reconcile(saved); // shows up straight away if it belongs on this page
      void reloadCollections(); // counts changed
      return saved;
    },
    [reconcile, reloadCollections],
  );

  /**
   * "Optimistic update": change the screen immediately, then tell the server.
   * If the server says no, put the old version back and re-throw so the caller can show the error.
   */
  const updateLink = useCallback(
    async (id: string, patch: LinkUpdate) => {
      const before = cache.current.get(id);
      if (!before) return;
      reconcile({ ...before, ...patch });
      try {
        const { link } = await api<{ link: Link }>(`/links/${id}`, { method: "PATCH", body: patch });
        reconcile(link); // the server's version wins
        if ("collectionId" in patch || "isArchived" in patch) void reloadCollections();
      } catch (err) {
        reconcile(before); // roll back
        throw err;
      }
    },
    [reconcile, reloadCollections],
  );

  const deleteLink = useCallback(
    async (id: string) => {
      const before = cache.current.get(id);
      removeFromFeed(id);
      try {
        await api(`/links/${id}`, { method: "DELETE" });
        void reloadCollections();
      } catch (err) {
        if (before) reconcile(before);
        throw err;
      }
    },
    [removeFromFeed, reconcile, reloadCollections],
  );

  const toggleFavourite = useCallback(
    async (id: string) => {
      const link = cache.current.get(id);
      if (link) await updateLink(id, { isFavourite: !link.isFavourite }).catch(() => {});
    },
    [updateLink],
  );

  // Fire-and-forget: nothing on screen depends on this succeeding
  const markOpened = useCallback(
    (id: string) => {
      const link = cache.current.get(id);
      if (link) reconcile({ ...link, lastOpenedAt: new Date().toISOString() });
      api(`/links/${id}/opened`, { method: "POST" }).catch(() => {});
    },
    [reconcile],
  );

  /** Ask the server for a forgotten link. The choice happens in Postgres (pick_surprise). */
  const pickSurprise = useCallback(async (excludeId?: string) => {
    const qs = excludeId ? `?exclude=${excludeId}` : "";
    const { link } = await api<{ link: Link | null }>(`/links/surprise${qs}`);
    if (link) cache.current.set(link.id, link);
    return link;
  }, []);

  /** "You also saved...": links closest in meaning (server: embeddings + pgvector) */
  const relatedLinks = useCallback(async (id: string) => {
    const { links } = await api<{ links: Link[] }>(`/links/${id}/related`);
    remember(links);
    return links;
  }, []);

  // The sources go into the cache so tapping a citation can open the link straight away
  const ask = useCallback(async (question: string) => {
    const result = await api<AskAnswer>("/ask", { method: "POST", body: { question }, slowNotice: false });
    remember(result.sources.map((s) => s.link));
    bumpCache();
    return result;
  }, []);

  const addExamples = useCallback(async () => {
    await api("/samples", { method: "POST" });
    await reloadCollections();
    refreshFeed();
  }, [reloadCollections, refreshFeed]);

  // ---------------------------------------------------------- collections CRUD

  const createCollection = useCallback(async (input: CollectionInput) => {
    const { collection } = await api<{ collection: Collection }>("/collections", { method: "POST", body: input });
    setCollections((prev) => [...prev, { ...collection, linkCount: 0, previewImages: [] }]);
    return collection;
  }, []);

  const updateCollection = useCallback(async (id: string, input: Partial<CollectionInput>) => {
    const { collection } = await api<{ collection: Collection }>(`/collections/${id}`, { method: "PATCH", body: input });
    setCollections((prev) => prev.map((c) => (c.id === id ? { ...c, ...collection } : c)));
    return collection;
  }, []);

  const deleteCollection = useCallback(
    async (id: string) => {
      await api(`/collections/${id}`, { method: "DELETE" });
      setCollections((prev) => prev.filter((c) => c.id !== id));
      // The database moved its links to Unsorted; mirror that in what we've cached
      for (const link of cache.current.values()) {
        if (link.collectionId === id) cache.current.set(link.id, { ...link, collectionId: null });
      }
      refreshFeed();
    },
    [refreshFeed],
  );

  const value = useMemo<LibraryValue>(
    () => ({
      feed,
      loadFeed,
      loadMore,
      refreshFeed,
      collections,
      collectionsStatus,
      collectionById,
      getLink,
      previewLink,
      suggestCollection,
      saveLink,
      updateLink,
      deleteLink,
      toggleFavourite,
      markOpened,
      pickSurprise,
      relatedLinks,
      ask,
      addExamples,
      createCollection,
      updateCollection,
      deleteCollection,
    }),
    [
      feed, loadFeed, loadMore, refreshFeed, collections, collectionsStatus, collectionById, getLink, previewLink, suggestCollection, saveLink,
      updateLink, deleteLink, toggleFavourite, markOpened, pickSurprise, relatedLinks, ask, addExamples, createCollection, updateCollection,
      deleteCollection,
    ],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryValue {
  const value = useContext(LibraryContext);
  if (!value) throw new Error("useLibrary must be used inside <LibraryProvider>");
  return value;
}
