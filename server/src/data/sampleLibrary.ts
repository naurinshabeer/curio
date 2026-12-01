import type { ContentType, PigmentName } from "../types/models.js";

/**
 * Example content a new user can load with one click ("Add example links"),
 * so the library has something in it before Phase 3 lets you save real links.
 */

export const sampleCollections: { key: string; name: string; description: string | null; color: PigmentName }[] = [
  { key: "food", name: "Food", description: "Things to cook, eventually.", color: "brick" },
  { key: "design", name: "Design", description: "Interiors, type and things that look right.", color: "plum" },
  { key: "tech", name: "Technology", description: "Tutorials, tools and deep dives.", color: "cobalt" },
  { key: "science", name: "Science", description: "Psychology, space and how things work.", color: "lagoon" },
  { key: "travel", name: "Travel", description: "Places to go one day.", color: "moss" },
  { key: "reading", name: "Long reads", description: null, color: "ochre" },
];

const img = (seed: string, w: number, h: number) => `https://picsum.photos/seed/${seed}/${w}/${h}`;

export interface SampleLink {
  url: string;
  title: string;
  description?: string;
  domain: string;
  siteName?: string;
  contentType: ContentType;
  collection?: string;
  notes?: string;
  thumbnailUrl?: string;
  isFavourite?: boolean;
  savedDaysAgo: number;
}

export const sampleLinks: SampleLink[] = [
  { url: "https://www.seriouseats.com/", title: "The one-bowl chocolate cake that never fails", description: "A dense, fudgy cake with hot coffee in the batter. No mixer, one bowl, forty minutes.", domain: "seriouseats.com", siteName: "Serious Eats", contentType: "recipe", notes: "Try with orange zest next time.", thumbnailUrl: img("curio-cake", 600, 760), collection: "food", isFavourite: true, savedDaysAgo: 0.2 },
  { url: "https://www.youtube.com/", title: "How a mechanical watch actually works", description: "Twenty minutes of gears, springs and escapements, explained with 3D animation.", domain: "youtube.com", siteName: "YouTube", contentType: "video", thumbnailUrl: img("curio-watch", 640, 360), collection: "science", savedDaysAgo: 1 },
  { url: "https://www.reddit.com/r/AskHistorians/", title: "What did people do for fun on long sea voyages in the 1700s?", description: "A long, sourced answer about card games, theatre, fiddles and a surprising amount of knitting.", domain: "reddit.com", siteName: "Reddit", contentType: "discussion", collection: "reading", savedDaysAgo: 2 },
  { url: "https://www.dezeen.com/", title: "A small Lisbon flat built around one long oak bench", description: "The architects removed every interior wall and let one piece of furniture do the work.", domain: "dezeen.com", siteName: "Dezeen", contentType: "article", thumbnailUrl: img("curio-lisbon", 600, 800), collection: "design", isFavourite: true, savedDaysAgo: 3 },
  { url: "https://realpython.com/", title: "Python decorators, from first principles", description: "Functions that take functions, closures, and why @ is just syntax.", domain: "realpython.com", siteName: "Real Python", contentType: "article", thumbnailUrl: img("curio-python", 600, 340), collection: "tech", savedDaysAgo: 4 },
  { url: "https://aeon.co/", title: "Why boredom is good for you", description: "Psychologists argue that the restless feeling of boredom is a signal, not a problem to be solved.", domain: "aeon.co", siteName: "Aeon", contentType: "article", thumbnailUrl: img("curio-boredom", 600, 420), collection: "science", savedDaysAgo: 6 },
  { url: "https://excalidraw.com/", title: "Excalidraw", description: "A virtual whiteboard for sketching hand-drawn-looking diagrams.", domain: "excalidraw.com", contentType: "tool", collection: "tech", savedDaysAgo: 8 },
  { url: "https://www.flickr.com/", title: "Faroe Islands in fog, a photo series", description: "Grass roofs, cliffs and very patient sheep.", domain: "flickr.com", siteName: "Flickr", contentType: "image", thumbnailUrl: img("curio-faroe", 600, 900), collection: "travel", isFavourite: true, savedDaysAgo: 10 },
  { url: "https://www.bonappetit.com/", title: "Crispy chilli oil noodles in fifteen minutes", domain: "bonappetit.com", siteName: "Bon Appétit", contentType: "recipe", thumbnailUrl: img("curio-noodles", 600, 600), collection: "food", savedDaysAgo: 13 },
  { url: "https://fonts.google.com/knowledge", title: "Choosing type for long-form reading", description: "x-height, contrast, and why your body text should be boring on purpose.", domain: "fonts.google.com", siteName: "Google Fonts Knowledge", contentType: "article", collection: "design", savedDaysAgo: 16 },
  { url: "https://www.atlasobscura.com/", title: "A library inside a lighthouse on the Norwegian coast", description: "You can stay the night, read anything on the shelves, and keep the lamp company.", domain: "atlasobscura.com", siteName: "Atlas Obscura", contentType: "article", thumbnailUrl: img("curio-lighthouse", 600, 720), collection: "travel", savedDaysAgo: 21 },
  { url: "https://news.ycombinator.com/", title: "Ask HN: What is the most useful small tool you've written for yourself?", domain: "news.ycombinator.com", siteName: "Hacker News", contentType: "discussion", savedDaysAgo: 25 },
  { url: "https://www.nasa.gov/", title: "Webb's newest image of a stellar nursery", description: "Pillars of dust and gas where new stars are forming, seen in infrared.", domain: "nasa.gov", siteName: "NASA", contentType: "image", thumbnailUrl: img("curio-nebula", 600, 480), collection: "science", savedDaysAgo: 30 },
  { url: "https://www.newyorker.com/", title: "The last typewriter repairman in the city", description: "A profile of a shop that has outlived three generations of technology.", domain: "newyorker.com", siteName: "The New Yorker", contentType: "article", collection: "reading", isFavourite: true, savedDaysAgo: 38 },
  { url: "https://www.are.na/", title: "Are.na channel: hand-painted shop signs", domain: "are.na", siteName: "Are.na", contentType: "image", thumbnailUrl: img("curio-signs", 600, 640), collection: "design", savedDaysAgo: 45 },
  { url: "https://jvns.ca/", title: "How DNS actually works, with comics", description: "A friendly zine-style walkthrough of resolvers, records and caching.", domain: "jvns.ca", contentType: "article", savedDaysAgo: 60 },
];
