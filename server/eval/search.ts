/**
 * Search quality evaluation: how many right links each search rule finds,
 * and how many wrong ones it shows.
 *
 *   cd server
 *   npx tsx eval/search.ts
 *
 * Downloads the embedding model on first run (34 MB), like the server does.
 * Keyword matching here imitates Postgres: every word you type must be the start
 * of some word in the link (that's what to_prefix_tsquery does).
 */
import { LocalEmbedder, linkEmbeddingText } from "../src/services/ai/embedder.js";
import { keywords, library, queries } from "./dataset.js";

const embedder = new LocalEmbedder({
  modelPath: process.env.CURIO_TEST_MODEL_PATH || undefined,
  cacheDir: process.env.EMBEDDING_CACHE_DIR || ".cache/models",
});
const dot = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const words = (text: string) => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const keywordMatch = (query: string, doc: string) => {
  const docWords = words(doc);
  return words(query).every((w) => docWords.some((d) => d.startsWith(w)));
};

type Gate = (similarity: number, zScore: number) => boolean;
const setups: { name: string; withKeywords: boolean; gate: Gate }[] = [
  { name: "Before: embeddings, z >= 1.75", withKeywords: false, gate: (s, z) => s >= 0.5 && z >= 1.75 },
  { name: "AI keywords, same rule", withKeywords: true, gate: (s, z) => s >= 0.5 && z >= 1.75 },
  { name: "AI keywords, z >= 2.0 and sim >= 0.6 (used)", withKeywords: true, gate: (s, z) => s >= 0.6 && z >= 2.0 },
];

const queryVectors = await Promise.all(queries.map(([q]) => embedder.embedQuery(q)));

console.log("\nSEARCH (24 searches, 43 right answers in total)");
for (const setup of setups) {
  const docText = library.map((l) => linkEmbeddingText({ ...l, aiKeywords: setup.withKeywords ? keywords[l.title] : null }));
  const docVectors = await embedder.embedDocuments(docText);
  let found = 0, wanted = 0, shown = 0, wrong = 0, wrongOnEmpty = 0;
  queries.forEach(([query, expected], qi) => {
    const sims = docVectors.map((v) => dot(queryVectors[qi], v));
    const mean = sims.reduce((a, b) => a + b) / sims.length;
    const sd = Math.sqrt(sims.reduce((a, b) => a + (b - mean) ** 2, 0) / sims.length);
    const twelfth = [...sims].sort((a, b) => b - a)[11];
    const results = library.filter((l, i) => {
      const doc = `${l.title} ${l.description} ${l.domain} ${setup.withKeywords ? keywords[l.title] : ""}`;
      return keywordMatch(query, doc) || (sims[i] >= twelfth && setup.gate(sims[i], (sims[i] - mean) / sd));
    });
    const right = results.filter((l) => expected.includes(l.title)).length;
    found += right; wanted += expected.length; shown += results.length; wrong += results.length - right;
    if (expected.length === 0) wrongOnEmpty += results.length;
  });
  console.log(`  ${setup.name.padEnd(44)} found ${found}/${wanted} (${Math.round((found / wanted) * 100)}%), wrong ${wrong} of ${shown} shown, ${wrongOnEmpty} on searches with no answer`);
}

// "You also saved": the 4 nearest links above a cut-off; is each one on the same topic?
console.log("\nRELATED LINKS (same topic = good)");
const topicOf = (i: number) => (i < 8 ? "food" : i < 15 ? "code" : i < 21 ? "travel" : i < 26 ? "science" : i < 31 ? "design" : i < 36 ? "mind" : "misc");
for (const [name, withKeywords, cutoff] of [["Before: cut-off 0.58", false, 0.58], ["AI keywords, cut-off 0.62 (used)", true, 0.62]] as const) {
  const vectors = await embedder.embedDocuments(library.map((l) => linkEmbeddingText({ ...l, aiKeywords: withKeywords ? keywords[l.title] : null })));
  let same = 0, other = 0;
  vectors.forEach((v, i) => {
    vectors
      .map((w, j) => ({ j, s: i === j ? -1 : dot(v, w) }))
      .filter((x) => x.s >= cutoff)
      .sort((a, b) => b.s - a.s)
      .slice(0, 4)
      .forEach((x) => (topicOf(x.j) === topicOf(i) ? same++ : other++));
  });
  console.log(`  ${name.padEnd(44)} ${same + other} shown, ${other} off-topic`);
}
