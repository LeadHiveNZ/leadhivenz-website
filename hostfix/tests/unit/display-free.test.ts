import { describe, expect, it } from "vitest";
import { FREE_WORDS, membershipWords, PORTFOLIO_OFFERED, tierLine } from "@/lib/markets/display";
import type { MembershipTier } from "@config/markets";

/**
 * Everything is free (DECISIONS.md, 2026-11-30, fifth entry). An owner setting up is told it is free and nothing
 * else: no retainer, no monthly price, no surcharge.
 */
describe("what an owner is told about membership on the way in", () => {
  const market = { currency: "NZD" as const, urgentSurchargeCents: 5000 };
  const free = { name: "Essential", monthlyPriceCents: 0, billingBasis: "per_property" } as unknown as MembershipTier;

  it("does not offer the retainer", () => {
    expect(PORTFOLIO_OFFERED).toBe(false);
  });

  it("says only that it is free: no price, no surcharge, no hours", () => {
    const words = membershipWords(free, market);
    expect(words).toBe(FREE_WORDS);
    expect(words).not.toMatch(/\$|NZ|extra|urgent|hours|a month\b|retainer|Portfolio/i);
    expect(words).toContain("no monthly fee");
  });

  it("is not the fuller line the price list uses", () => {
    expect(membershipWords(free, market)).not.toBe(tierLine(free, market));
  });
});
