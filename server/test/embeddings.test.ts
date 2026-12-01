import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LocalEmbedder, linkEmbeddingText, toPgVector } from "../src/services/ai/embedder.js";

describe("embedding helpers", () => {
  it("builds the text to embed from everything that says what a link is about", () => {
    const text = linkEmbeddingText({ title: "Cake", description: " Fudgy ", notes: null, siteName: null, domain: "seriouseats.com" });
    assert.equal(text, "Cake\nFudgy\nseriouseats.com");
  });

  it("writes vectors the way pgvector reads them", () => {
    assert.equal(toPgVector([0.1234567891, -2, 0]), "[0.123457,-2,0]");
  });
});

/**
 * These load the real model, so they only run when you point them at a model folder:
 *   CURIO_TEST_MODEL_PATH=/path/to/models npm test -w server
 * (The folder must contain Xenova/bge-small-en-v1.5.)
 */
const modelPath = process.env.CURIO_TEST_MODEL_PATH;

describe("LocalEmbedder (real model)", { skip: !modelPath && "set CURIO_TEST_MODEL_PATH to run" }, () => {
  const embedder = new LocalEmbedder({ modelPath });
  const cosine = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0); // vectors are normalised

  it("makes 384-number vectors", async () => {
    const [v] = await embedder.embedDocuments(["hello"]);
    assert.equal(v.length, 384);
  });

  it("puts similar meanings close together, even with no shared words", async () => {
    const [query] = [await embedder.embedQuery("sleep")];
    const [insomnia, cake] = await embedder.embedDocuments(["Insomnia tips from doctors", "One-bowl chocolate cake recipe"]);
    assert.ok(cosine(query, insomnia) > cosine(query, cake) + 0.1, `${cosine(query, insomnia)} vs ${cosine(query, cake)}`);
  });

  it("ranks the right link first for realistic searches", async () => {
    const docs = [
      "Learn React hooks in an hour\nuseState and useEffect explained",
      "One-bowl chocolate cake recipe\nFudgy and easy",
      "A weekend in Coorg\nCoffee estates and misty hills",
      "Scandinavian living room ideas\nMinimal interiors with warm wood",
      "Python decorators from first principles",
    ];
    const vectors = await embedder.embedDocuments(docs);
    const cases: [string, number][] = [["frontend programming", 0], ["baking dessert", 1], ["holiday in the mountains", 2], ["home decor", 3]];
    for (const [query, expected] of cases) {
      const q = await embedder.embedQuery(query);
      const best = vectors.map((v, i) => [cosine(q, v), i] as const).sort((a, b) => b[0] - a[0])[0][1];
      assert.equal(best, expected, `"${query}" should match "${docs[expected]}", got "${docs[best]}"`);
    }
  });
});

describe("Categorising with unusual collection names (real model)", { skip: !modelPath && "set CURIO_TEST_MODEL_PATH to run" }, () => {
  it("rules + meaning: mostly right, never wrong", async () => {
    const { RuleClassifier } = await import("../src/services/categorise/ruleClassifier.js");
    const { SimilarityClassifier } = await import("../src/services/categorise/similarityClassifier.js");
    const { CascadeClassifier } = await import("../src/services/categorise/cascadeClassifier.js");
    const cascade = new CascadeClassifier(new RuleClassifier(), new SimilarityClassifier(new LocalEmbedder({ modelPath })), null);
    const names = ["Yum", "Nerd stuff", "Someday trips", "Flat makeover", "How minds work", "Getting rich slowly"];
    const collections = names.map((name) => ({ id: name, name, description: null, keywords: [] }));
    const cases: [string, string, string, string | null][] = [
      ["Yum", "seriouseats.com", "The one-bowl chocolate cake that never fails", "Fudgy cake with coffee in the batter"],
      ["Yum", "youtube.com", "Easy Pasta Recipe in 15 Minutes", "Quick weeknight pasta"],
      ["Yum", "instagram.com", "Mango cheesecake no bake", null],
      ["Nerd stuff", "realpython.com", "Python decorators, from first principles", "Closures and why @ is just syntax"],
      ["Someday trips", "youtube.com", "10 days in Japan - travel vlog", "Tokyo, Kyoto and Osaka"],
      ["Flat makeover", "dezeen.com", "A small Lisbon flat built around one oak bench", "Removing every interior wall"],
      ["How minds work", "aeon.co", "Why boredom is good for you", "Psychologists argue boredom is a signal"],
      ["Getting rich slowly", "investopedia.com", "Index funds explained for beginners", "Low fees and diversification"],
      ["Getting rich slowly", "zerodha.com", "How SIPs work", "Systematic investment plans"],
    ];
    let right = 0;
    for (const [expected, domain, title, description] of cases) {
      const s = await cascade.suggest({ url: `https://${domain}/`, title, description, domain, siteName: null, contentType: "article" }, collections);
      if (s) assert.equal(s.collectionId, expected, `"${title}" was put in ${s.collectionId}`); // never wrong
      if (s?.collectionId === expected) right++;
    }
    assert.ok(right >= 6, `only ${right} of ${cases.length} right`);
  });
});
