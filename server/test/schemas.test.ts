import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CreateCollectionBody, UpdateCollectionBody } from "../src/schemas/collections.schema.js";
import { UpdateBody } from "../src/schemas/links.schema.js";

describe("collection rules", () => {
  it("cleans up names and keywords", () => {
    const parsed = CreateCollectionBody.parse({ name: "  Food  ", keywords: [" Bake", "bake", "", "OVEN "] });
    assert.equal(parsed.name, "Food");
    assert.deepEqual(parsed.keywords, ["bake", "oven"]);
    assert.equal(parsed.color, "slate"); // default colour
  });

  it("rejects blank names, unknown colours and extra fields", () => {
    assert.throws(() => CreateCollectionBody.parse({ name: "   " }));
    assert.throws(() => CreateCollectionBody.parse({ name: "Food", color: "neon" }));
    assert.throws(() => CreateCollectionBody.parse({ name: "Food", user_id: "someone" }));
  });

  it("requires at least one change when editing", () => {
    assert.throws(() => UpdateCollectionBody.parse({}));
    assert.deepEqual(UpdateCollectionBody.parse({ color: "moss" }), { color: "moss" });
  });
});

describe("link edit rules (PATCH /api/links/:id)", () => {
  it("allows moving to Unsorted with collectionId: null", () => {
    assert.deepEqual(UpdateBody.parse({ collectionId: null }), { collectionId: null });
  });

  it("only includes the fields that were sent", () => {
    assert.deepEqual(Object.keys(UpdateBody.parse({ title: " New title " })), ["title"]);
  });

  it("rejects empty edits and fields that can't be edited", () => {
    assert.throws(() => UpdateBody.parse({}));
    assert.throws(() => UpdateBody.parse({ url: "https://elsewhere.com" }));
    assert.throws(() => UpdateBody.parse({ title: "" }));
  });
});

describe("library query rules (GET /api/links)", () => {
  it("turns query-string text into real values, with defaults", async () => {
    const { ListQuery } = await import("../src/schemas/links.schema.js");
    assert.deepEqual(ListQuery.parse({}), { favourites: false, archived: false, sort: "newest", limit: 30, offset: 0 });
    const parsed = ListQuery.parse({ q: "cake", type: "recipe", favourites: "true", offset: "30", collection: "unsorted" });
    assert.equal(parsed.favourites, true);
    assert.equal(parsed.offset, 30);
    assert.equal(parsed.collection, "unsorted");
  });

  it("rejects nonsense", async () => {
    const { ListQuery } = await import("../src/schemas/links.schema.js");
    assert.throws(() => ListQuery.parse({ sort: "random" }));
    assert.throws(() => ListQuery.parse({ limit: "500" }));
    assert.throws(() => ListQuery.parse({ collection: "not-an-id" }));
    assert.throws(() => ListQuery.parse({ type: "podcast" }));
  });
});
