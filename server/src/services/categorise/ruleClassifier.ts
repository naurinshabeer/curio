import { TOPICS, type Topic } from "./topics.js";
import type { CategoriseInput, Classifier, CollectionForClassifier, Suggestion } from "./types.js";

/**
 * A rule-based classifier: no AI, no paid API, fully predictable.
 *
 * For every one of the user's collections it adds up points from evidence:
 *
 *   evidence                                          points
 *   ------------------------------------------------  ------
 *   you've filed links from this site here before         4 (+1 if it's 3+ links)
 *   one of the collection's own keywords appears          4 each (max 8)
 *   the collection's whole name appears in the link       4
 *     ...or single words of its name appear               3 each (max 6)
 *   the site is a well-known site for its topic           5
 *   the link's type fits the topic:
 *     a specific type (Recipe -> Food)                    4
 *     a generic type (Article -> Long reads)              2
 *   topic keywords appear in the title/description        3 for the first,
 *                                                         +1 each after (max 5)
 *
 * Topic points count in full when the collection's whole name matches the topic
 * ("Design"), and at 75% when only one word does ("Travel / Inspiration" is
 * mostly about travel, a little about design).
 *
 * Words are compared by their stem ("psychologists" and "psychology" both
 * become "psycholog"), so different forms of a word still match.
 *
 * The highest total wins if it reaches MIN_SCORE and isn't tied with another
 * collection. Otherwise we suggest nothing: a wrong guess is worse than no guess.
 */

const MIN_SCORE = 3;
// "Article" or "Video" says little about the topic; "Recipe" says a lot
const GENERIC_TYPES = new Set(["article", "video", "website", "image", "other"]);
const HIGH_CONFIDENCE = 6;

export class RuleClassifier implements Classifier {
  readonly name = "rules";

  async suggest(input: CategoriseInput, collections: CollectionForClassifier[]): Promise<Suggestion | null> {
    if (collections.length === 0) return null;

    const text = stemText(normalise([input.title, input.description, input.siteName, urlWords(input.url)].join(" ")));
    const domain = input.domain.toLowerCase();

    const scored = collections
      .map((collection) => ({
        collection,
        ...scoreCollection(collection, {
          text,
          domain,
          contentType: input.contentType,
          previousCount: input.history?.[collection.id] ?? 0,
        }),
      }))
      .sort((a, b) => b.score - a.score);

    const [best, runnerUp] = scored;
    if (!best || best.score < MIN_SCORE) return null;
    if (runnerUp && runnerUp.score === best.score) return null; // a tie: we genuinely can't tell

    return {
      collectionId: best.collection.id,
      confidence: best.score >= HIGH_CONFIDENCE ? "high" : "medium",
      reasons: best.reasons.slice(0, 3),
    };
  }
}

interface Evidence {
  text: string; // normalised and stemmed: see stemText()
  domain: string;
  contentType: CategoriseInput["contentType"];
  previousCount?: number; // links from this same site you already filed in this collection
}

export function scoreCollection(collection: CollectionForClassifier, evidence: Evidence): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  // 0. Your own history: Curio learns where you put links from each site
  const previous = evidence.previousCount ?? 0;
  if (previous > 0) {
    score += previous >= 3 ? 5 : 4;
    reasons.push(`you’ve saved ${previous === 1 ? "a link" : `${previous} links`} from ${evidence.domain} here`);
  }

  // 1. The user's own keywords: the strongest signal, because they chose them
  let keywordHits = 0;
  for (const keyword of collection.keywords) {
    if (keywordHits < 2 && containsPhrase(evidence.text, keyword)) {
      score += 4;
      keywordHits++;
      reasons.push(`mentions “${keyword}”`);
    }
  }

  // 2. The collection's name itself ("Python" collection, link mentions python)
  const name = normalise(collection.name);
  if (name.length >= 3 && containsPhrase(evidence.text, name)) {
    score += 4;
    reasons.push(`mentions “${collection.name.toLowerCase()}”`);
  } else {
    // ...or single words from a longer name ("Science / Psychology" -> "psychology")
    const words = name.split(" ").filter((w) => w.length >= 4 && !STOPWORDS.has(w));
    const hits = words.filter((w) => containsPhrase(evidence.text, w)).slice(0, 2);
    for (const word of hits) {
      score += 3;
      reasons.push(`mentions “${word}”`);
    }
  }

  // 3-5. Built-in topic knowledge, if the collection's name matches a topic
  for (const { topic, weight } of topicsFor(collection)) {
    if (topic.domains.some((d) => evidence.domain === d || evidence.domain.endsWith(`.${d}`))) {
      score += 5 * weight;
      reasons.push(`from ${evidence.domain}`);
    }
    if (topic.contentTypes?.includes(evidence.contentType)) {
      score += (GENERIC_TYPES.has(evidence.contentType) ? 2 : 4) * weight;
      reasons.push(`looks like ${article(evidence.contentType)} ${evidence.contentType}`);
    }
    // Count each word root once: "recipe" and "recipes" are one piece of evidence, not two
    const seen = new Set<string>();
    const hits = topic.keywords.filter((k) => {
      const root = stemText(normalise(k));
      if (seen.has(root) || !containsPhrase(evidence.text, k)) return false;
      seen.add(root);
      return true;
    });
    if (hits.length > 0) {
      score += Math.min(hits.length + 2, 5) * weight; // 1 word = 3, 2 = 4, 3+ = 5
      reasons.push(`mentions ${hits.slice(0, 2).map((h) => `“${h}”`).join(" and ")}`);
    }
  }

  return { score, reasons: [...new Set(reasons)] };
}

/**
 * Topics this collection is about. weight 1 = the whole name matches the topic;
 * 0.75 = only one word of a longer name does.
 */
export function topicsFor(collection: CollectionForClassifier): { topic: Topic; weight: number }[] {
  const name = normalise(collection.name);
  const words = new Set(name.split(" "));
  const matches: { topic: Topic; weight: number }[] = [];
  for (const topic of TOPICS) {
    if (topic.names.includes(name)) matches.push({ topic, weight: 1 });
    else if (topic.names.some((n) => !n.includes(" ") && words.has(n))) matches.push({ topic, weight: 0.75 });
  }
  return matches;
}

/** "Science / Psychology!" -> "science psychology" */
export function normalise(value: string | null | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // é -> e
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Whole-word match on stems, so "cat" doesn't match "category" but "islands" matches "island" */
function containsPhrase(stemmedText: string, phrase: string): boolean {
  const p = stemText(normalise(phrase));
  return p.length > 0 && ` ${stemmedText} `.includes(` ${p} `);
}

/** Stem every word in an already-normalised string. */
export function stemText(text: string): string {
  return text.split(" ").map(stem).join(" ");
}

/**
 * A deliberately tiny stemmer: chops common English endings so word forms line up.
 *   recipes -> recipe     stories -> story      psychologists / psychology -> psycholog
 *   cooking -> cook       islands -> island
 * Real search engines use the Porter stemmer; this is enough for short titles.
 */
export function stem(word: string): string {
  let w = word;
  if (w.length > 4 && w.endsWith("ies")) w = `${w.slice(0, -3)}y`;
  else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us")) w = w.slice(0, -1);
  // (No "-er": it turns "poster" into "post" and "paper" into "pap")
  for (const suffix of ["ical", "ist", "ing", "ic", "y"]) {
    if (w.endsWith(suffix) && w.length - suffix.length >= 4) return w.slice(0, -suffix.length);
  }
  return w;
}

// Words too common in collection names to mean anything on their own
// ("How SIPs work" shouldn't match a collection called "How minds work" because of "work")
const STOPWORDS = new Set([
  "and", "the", "for", "things", "stuff", "with", "from", "later", "ideas", "misc", "other", "how", "what", "why",
  "work", "works", "make", "good", "best", "great", "cool", "life", "time", "getting", "slowly", "someday", "random",
  "interesting", "important", "maybe", "list", "my", "some", "more", "new", "old", "about",
]);

/** URLs often contain useful words: /recipes/chocolate-cake -> "recipes chocolate cake" */
function urlWords(url: string): string {
  try {
    const u = new URL(url);
    return `${u.pathname} ${u.hostname.split(".").slice(0, -1).join(" ")}`;
  } catch {
    return "";
  }
}

function article(word: string): string {
  return /^[aeiou]/.test(word) ? "an" : "a";
}
