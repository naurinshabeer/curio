import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RuleClassifier, normalise, stem } from "../src/services/categorise/ruleClassifier.js";
import type { CategoriseInput, CollectionForClassifier } from "../src/services/categorise/types.js";

const classifier = new RuleClassifier();

// A typical set of collections, with names written the way people really write them
const collections: CollectionForClassifier[] = [
  { id: "food", name: "Food", description: null, keywords: [] },
  { id: "science", name: "Science / Psychology", description: null, keywords: [] },
  { id: "design", name: "Design", description: "Interiors and things that look right", keywords: [] },
  { id: "tech", name: "Technology", description: null, keywords: [] },
  { id: "travel", name: "Travel / Inspiration", description: null, keywords: [] },
];

function link(partial: Partial<CategoriseInput> & { title: string; domain: string }): CategoriseInput {
  return { url: `https://${partial.domain}/`, description: null, siteName: null, contentType: "website", ...partial };
}

async function suggestId(input: CategoriseInput, list = collections) {
  return (await classifier.suggest(input, list))?.collectionId ?? null;
}

describe("RuleClassifier: the examples from the project brief", () => {
  it("a chocolate cake recipe -> Food", async () => {
    const input = link({
      title: "The one-bowl chocolate cake that never fails",
      domain: "seriouseats.com",
      url: "https://www.seriouseats.com/one-bowl-chocolate-cake",
      contentType: "recipe",
    });
    assert.equal(await suggestId(input), "food");
  });

  it("an article about psychology -> Science / Psychology", async () => {
    const input = link({
      title: "Why boredom is good for you",
      description: "Psychologists argue that boredom is a signal from the brain, not a problem.",
      domain: "aeon.co",
      contentType: "article",
    });
    assert.equal(await suggestId(input), "science");
  });

  it("an interior design website -> Design", async () => {
    const input = link({ title: "A small Lisbon flat built around one oak bench", description: "Interior architecture by Atelier X", domain: "dezeen.com" });
    assert.equal(await suggestId(input), "design");
  });

  it("a Python tutorial -> Technology", async () => {
    const input = link({ title: "Python decorators, a beginner tutorial", domain: "realpython.com", contentType: "article" });
    assert.equal(await suggestId(input), "tech");
  });

  it("a travel photography website -> Travel / Inspiration", async () => {
    const input = link({ title: "Faroe Islands in fog: a travel photo series", domain: "example-photos.com", contentType: "image" });
    assert.equal(await suggestId(input), "travel");
  });
});

describe("RuleClassifier: behaviour", () => {
  it("suggests nothing when there's no real evidence", async () => {
    assert.equal(await suggestId(link({ title: "Untitled", domain: "random-site.net" })), null);
  });

  it("suggests nothing when the user has no collections", async () => {
    assert.equal(await suggestId(link({ title: "Chocolate cake", domain: "seriouseats.com", contentType: "recipe" }), []), null);
  });

  it("uses the collection's own keywords, even with an unusual name", async () => {
    const mine = [...collections, { id: "mum", name: "Things for Mum", description: null, keywords: ["knitting", "yarn"] }];
    assert.equal(await suggestId(link({ title: "Beginner knitting patterns with chunky yarn", domain: "craftsite.com" }), mine), "mum");
  });

  it("matches whole words only", async () => {
    // "category" must not count as "cat"; "cooked" isn't in the list but "cook" shouldn't match "cookbook"
    const pets = [{ id: "pets", name: "Pets", description: null, keywords: ["cat"] }];
    assert.equal(await suggestId(link({ title: "Category theory for programmers", domain: "x.com" }), pets), null);
  });

  it("explains itself", async () => {
    const suggestion = await classifier.suggest(link({ title: "Paneer curry", domain: "hebbarskitchen.com", contentType: "recipe" }), collections);
    assert.equal(suggestion?.collectionId, "food");
    assert.equal(suggestion?.confidence, "high");
    assert.ok(suggestion?.reasons.some((r) => r.includes("recipe")), JSON.stringify(suggestion?.reasons));
  });

  it("stems word forms so they line up", () => {
    assert.equal(stem("psychologists"), stem("psychology"));
    assert.equal(stem("islands"), "island");
    assert.equal(stem("recipes"), "recipe");
    assert.equal(stem("stories"), stem("story"));
    assert.equal(stem("cooking"), "cook");
    assert.equal(stem("glass"), "glass"); // not "glas"
    assert.notEqual(stem("poster"), stem("post")); // a real bug this test now guards against
  });

  it("normalises names", () => {
    assert.equal(normalise("  Science / Psychology! "), "science psychology");
    assert.equal(normalise("Café"), "cafe");
  });
});

describe("RuleClassifier: realistic links against the example collections", () => {
  // The same six collections "Add example links" creates
  const examples: CollectionForClassifier[] = ["Food", "Design", "Technology", "Science", "Travel", "Long reads"].map((name) => ({
    id: name,
    name,
    description: null,
    keywords: [],
  }));

  // [expected collection, domain, title, description, type]
  const cases: [string, string, string, string | null, CategoriseInput["contentType"]][] = [
    ["Food", "youtube.com", "Easy Pasta Recipe in 15 Minutes", "Quick weeknight pasta with garlic", "video"],
    ["Food", "instagram.com", "Mango cheesecake no bake", null, "website"],
    ["Food", "nytimes.com", "The Best Banana Bread", "Moist, tender banana bread", "article"],
    ["Technology", "youtube.com", "Learn React in 1 Hour - Full Course for Beginners", "React tutorial", "video"],
    ["Technology", "medium.com", "Understanding async/await in JavaScript", "A deep dive into promises", "article"],
    ["Technology", "reddit.com", "Which Linux distro should I use for programming?", null, "discussion"],
    ["Design", "pinterest.com", "Scandinavian living room ideas", "Minimal interiors with warm wood", "image"],
    ["Design", "behance.net", "Brand identity for a coffee roaster", "Logo and packaging design", "website"],
    ["Science", "bbc.com", "Why do we dream? Scientists have a new theory", "Neuroscientists studied sleep", "article"],
    ["Science", "youtube.com", "The Insane Biology of: The Octopus", null, "video"],
    ["Travel", "youtube.com", "10 days in Japan - travel vlog", "Tokyo, Kyoto and Osaka", "video"],
    ["Travel", "thehindu.com", "A weekend in Coorg", "Coffee estates and misty hills", "article"],
    ["Long reads", "newyorker.com", "The Secret Life of a Museum Guard", "A profile", "article"],
  ];

  for (const [expected, domain, title, description, contentType] of cases) {
    it(`${title} -> ${expected}`, async () => {
      assert.equal(await suggestId(link({ title, description, domain, contentType }), examples), expected);
    });
  }

  it("learns from history: sites you've filed before go to the same place", async () => {
    // Nothing in this title points anywhere...
    const input = link({ title: "Untitled post 4471", domain: "myfavouriteblog.com" });
    assert.equal(await suggestId(input, examples), null);
    // ...but you've put two links from this site in Design before
    const withHistory = await classifier.suggest({ ...input, history: { Design: 2 } }, examples);
    assert.equal(withHistory?.collectionId, "Design");
    assert.ok(withHistory?.reasons[0].includes("you’ve saved 2 links"));
  });
});
