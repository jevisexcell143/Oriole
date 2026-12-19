import { describe, it, expect } from "vitest";
import { looksLikeEmail } from "../server/security.ts";

// looksLikeEmail replaced the pattern /^[^\s@]+@[^\s@]+\.[^\s@]+$/, which CodeQL flagged as a regular-expression denial of service
// (alert: js/polynomial-redos). These tests show the new function gives the same answers, and that the crafted string is harmless.
const OLD = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

describe("looksLikeEmail (server/security.ts)", () => {
  it("accepts ordinary addresses and refuses obvious non-addresses", () => {
    for (const ok of ["a@b.c", "ama.mensah@school.edu.gh", "first+tag@sub.domain.org", "a@b.c.d", "x@y..z"]) expect(looksLikeEmail(ok), ok).toBe(true);
    for (const bad of ["", "plain", "@b.c", "a@", "a@b", "a@.c", "a@b.", "a b@c.d", "a@b c.d", "a@@b.c", "a@b@c.d", "a\n@b.c"]) expect(looksLikeEmail(bad), JSON.stringify(bad)).toBe(false);
  });

  it("gives the same answer as the old pattern for every short string over an alphabet of '@', '.', 'a', ' ' and a newline", () => {
    const alphabet = ["a", "@", ".", " ", "\n"];
    let checked = 0;
    const walk = (prefix: string, left: number) => {
      expect(looksLikeEmail(prefix), JSON.stringify(prefix)).toBe(OLD.test(prefix));
      checked++;
      if (left === 0) return;
      for (const ch of alphabet) walk(prefix + ch, left - 1);
    };
    walk("", 7);
    expect(checked).toBeGreaterThan(90_000);
  });

  it("refuses anything longer than an address can be (254 characters)", () => {
    expect(looksLikeEmail("a".repeat(250) + "@b.c")).toBe(true); // exactly 254
    expect(looksLikeEmail("a".repeat(251) + "@b.c")).toBe(false); // 255
  });

  it("is not slowed down by the crafted value that made the old pattern slow", () => {
    // '!@!.' followed by many '!.' — long enough that the old pattern would take a very long time.
    const crafted = "!@!." + "!.".repeat(50_000);
    const started = performance.now();
    expect(looksLikeEmail(crafted)).toBe(false);
    // and a crafted value just under the length limit is still answered at once
    const nearLimit = "!@!." + "!.".repeat(125);
    expect(looksLikeEmail(nearLimit)).toBe(true);
    expect(performance.now() - started).toBeLessThan(200);
  });
});
