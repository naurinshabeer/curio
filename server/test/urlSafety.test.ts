import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isPublicAddress, parseUserUrl } from "../src/services/metadata/urlSafety.js";

/**
 * Run with:  npm test -w server
 * Each it() is one small claim about the code. If the code changes in a way that
 * breaks a claim, the test fails and tells you which one.
 */

describe("parseUserUrl", () => {
  it("adds https:// when it's missing", () => {
    assert.equal(parseUserUrl("example.com/page").toString(), "https://example.com/page");
  });

  it("drops #fragments so the same page isn't saved twice", () => {
    assert.equal(parseUserUrl("https://example.com/a#section-2").toString(), "https://example.com/a");
  });

  const blocked: [string, string][] = [
    ["javascript:alert(1)", "non-http protocol"],
    ["file:///etc/passwd", "local file"],
    ["ftp://example.com", "ftp"],
    ["https://user:pass@example.com", "credentials in URL"],
    ["https://example.com:8080", "unusual port"],
    ["http://localhost:3000", "localhost"],
    ["http://localhost", "localhost, default port"],
    ["http://printer.local", ".local name"],
    ["http://intranet", "single-word hostname"],
    ["http://127.0.0.1", "loopback IPv4"],
    ["http://10.1.2.3", "private 10/8"],
    ["http://192.168.1.1", "private 192.168/16"],
    ["http://172.16.0.5", "private 172.16/12"],
    ["http://169.254.169.254/latest/meta-data", "cloud metadata address"],
    ["http://[::1]", "loopback IPv6"],
    ["http://[::ffff:127.0.0.1]", "IPv4-mapped loopback"],
    ["http://2130706433", "127.0.0.1 written as one number"],
    ["http://0x7f.1", "127.0.0.1 written in hex"],
  ];

  for (const [input, why] of blocked) {
    it(`rejects ${why}: ${input}`, () => {
      assert.throws(() => parseUserUrl(input), (err: { status?: number }) => err.status === 400);
    });
  }
});

describe("isPublicAddress", () => {
  it("allows normal public addresses", () => {
    assert.equal(isPublicAddress("8.8.8.8"), true);
    assert.equal(isPublicAddress("2606:4700:4700::1111"), true);
  });

  it("blocks reserved ranges", () => {
    for (const address of ["127.0.0.1", "10.0.0.1", "100.64.0.1", "169.254.1.1", "0.0.0.0", "224.0.0.1", "::1", "fc00::1", "fe80::1", "::ffff:10.0.0.1"]) {
      assert.equal(isPublicAddress(address), false, address);
    }
  });

  it("treats garbage as not public", () => {
    assert.equal(isPublicAddress("not-an-ip"), false);
  });
});
