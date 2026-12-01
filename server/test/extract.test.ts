import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { detectContentType } from "../src/services/metadata/contentType.js";
import { extractMetadata, relevantHtml } from "../src/services/metadata/extract.js";
import { youTubeVideoId } from "../src/services/metadata/youtube.js";

describe("extractMetadata", () => {
  it("prefers Open Graph tags and makes image URLs absolute", () => {
    const html = `<html><head>
      <title>Plain title | Site</title>
      <meta property="og:title" content="  The   best   cake  ">
      <meta property="og:description" content="Fudgy.">
      <meta property="og:image" content="/img/cake.jpg">
      <meta property="og:image:width" content="1200">
      <meta property="og:site_name" content="Bake Club">
      <meta name="description" content="ignored because og:description exists">
    </head></html>`;
    const m = extractMetadata(html, new URL("https://www.bakeclub.com/recipes/cake"));
    assert.equal(m.title, "The best cake"); // whitespace collapsed
    assert.equal(m.description, "Fudgy.");
    assert.equal(m.thumbnailUrl, "https://www.bakeclub.com/img/cake.jpg");
    assert.equal(m.thumbnailWidth, 1200);
    assert.equal(m.siteName, "Bake Club");
    assert.equal(m.domain, "bakeclub.com");
  });

  it("falls back to <title> and meta description", () => {
    const html = `<title>Just a page</title><meta name="description" content="Plain description">`;
    const m = extractMetadata(html, new URL("https://example.org/x"));
    assert.equal(m.title, "Just a page");
    assert.equal(m.description, "Plain description");
    assert.equal(m.thumbnailUrl, null);
    assert.equal(m.contentType, "website");
  });

  it("uses the domain as a title when the page has none", () => {
    assert.equal(extractMetadata("<html></html>", new URL("https://www.quiet.site/")).title, "quiet.site");
  });

  it("finds a Recipe inside a JSON-LD @graph and survives broken JSON-LD", () => {
    const html = `
      <script type="application/ld+json">{ this is not json </script>
      <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":["Recipe"]}]}</script>
      <title>Soup</title>`;
    assert.equal(extractMetadata(html, new URL("https://food.example/soup")).contentType, "recipe");
  });

  it("ignores a canonical URL that points at a different site", () => {
    const html = `<link rel="canonical" href="https://evil.example/other"><title>t</title>`;
    assert.equal(extractMetadata(html, new URL("https://good.example/a")).url, "https://good.example/a");
  });
});

describe("detectContentType", () => {
  it("knows common sites, including subdomains", () => {
    assert.equal(detectContentType({ domain: "reddit.com", ogType: null, jsonLdTypes: [] }), "discussion");
    assert.equal(detectContentType({ domain: "someone.substack.com", ogType: null, jsonLdTypes: [] }), "article");
  });

  it("uses og:type as a hint", () => {
    assert.equal(detectContentType({ domain: "x.com", ogType: "video.other", jsonLdTypes: [] }), "video");
  });
});

describe("youTubeVideoId", () => {
  it("reads ids from the usual link shapes", () => {
    assert.equal(youTubeVideoId(new URL("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")), "dQw4w9WgXcQ");
    assert.equal(youTubeVideoId(new URL("https://youtu.be/dQw4w9WgXcQ")), "dQw4w9WgXcQ");
    assert.equal(youTubeVideoId(new URL("https://youtube.com/shorts/dQw4w9WgXcQ")), "dQw4w9WgXcQ");
    assert.equal(youTubeVideoId(new URL("https://youtube.com/feed/trending")), null);
  });
});

describe("relevantHtml (parse only what we read)", () => {
  const filler = "<p>" + "words ".repeat(5000) + "</p>";
  const page = `<html><head><title>Head title</title><meta property="og:image" content="/a.jpg"></head>
    <body>${filler}<h1>Big <em>heading</em></h1>${filler}
    <script type="application/ld+json">{"@type":"Recipe"}</script>${filler}</body></html>`;

  it("keeps the head, JSON-LD from the body and the first h1, and drops the rest", () => {
    const slim = relevantHtml(page);
    assert.ok(slim.length < 500, `expected a small document, got ${slim.length} characters`);
    assert.match(slim, /Head title/);
    assert.match(slim, /"@type":"Recipe"/);
    assert.match(slim, /<h1>Big <em>heading<\/em><\/h1>/);
  });

  it("still finds a Recipe declared in the body", () => {
    const m = extractMetadata(page, new URL("https://food.example/r"));
    assert.equal(m.title, "Head title");
    assert.equal(m.contentType, "recipe");
    assert.equal(m.thumbnailUrl, "https://food.example/a.jpg");
  });

  it("uses the body's h1 when the head has no title", () => {
    const html = `<html><head></head><body>${filler}<h1>Only heading</h1></body></html>`;
    assert.equal(extractMetadata(html, new URL("https://x.example/")).title, "Only heading");
  });
});
