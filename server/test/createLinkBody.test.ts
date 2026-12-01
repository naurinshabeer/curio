import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CreateBody } from "../src/schemas/links.schema.js";

/**
 * A "contract" test: the save form sends exactly this shape (a preview from
 * /api/metadata plus collectionId and notes). If the server's rules and the
 * client's data ever drift apart again, this fails instead of the Save button.
 */
const fromSaveForm = {
  url: "https://www.seriouseats.com/brownies",
  title: "Chewy brownies, explained",
  description: "Why some brownies are fudgy.",
  thumbnailUrl: "https://example.com/brownie.jpg",
  thumbnailWidth: 1200,
  thumbnailHeight: 630,
  domain: "seriouseats.com",
  siteName: "Serious Eats",
  contentType: "recipe",
  collectionId: null,
  notes: null,
};

describe("CreateBody (POST /api/links)", () => {
  it("accepts exactly what the save form sends", () => {
    const parsed = CreateBody.parse(fromSaveForm);
    assert.equal(parsed.title, "Chewy brownies, explained");
  });

  it("accepts a preview with no image or description", () => {
    CreateBody.parse({ ...fromSaveForm, thumbnailUrl: null, thumbnailWidth: null, thumbnailHeight: null, description: null, siteName: null });
  });

  it("turns empty notes into null", () => {
    assert.equal(CreateBody.parse({ ...fromSaveForm, notes: "   " }).notes, null);
  });

  it("still rejects unexpected fields and bad values", () => {
    assert.throws(() => CreateBody.parse({ ...fromSaveForm, userId: "someone-else" }));
    assert.throws(() => CreateBody.parse({ ...fromSaveForm, title: "  " }));
    assert.throws(() => CreateBody.parse({ ...fromSaveForm, thumbnailUrl: "javascript:alert(1)" }));
    assert.throws(() => CreateBody.parse({ ...fromSaveForm, contentType: "podcast" }));
  });
});
