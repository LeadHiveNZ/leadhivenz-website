import { describe, expect, it } from "vitest";
import { readPrefill } from "@/lib/leads/prefill";

/** The cookie the public page leaves so the sign-up form is already filled in. It is untrusted text. */
describe("details carried from the public page to sign-up", () => {
  const typed = { name: "Aroha Ngata", email: "aroha@example.com", phone: "021 555 0142" };

  it("reads what the owner typed, as stored or still percent-encoded", () => {
    expect(readPrefill(JSON.stringify(typed))).toEqual(typed);
    expect(readPrefill(encodeURIComponent(JSON.stringify(typed)))).toEqual(typed);
  });

  it("keeps a name with a macron", () => {
    expect(readPrefill(encodeURIComponent(JSON.stringify({ name: "Mārama Tāne" })))).toEqual({ name: "Mārama Tāne" });
  });

  it("gives empty boxes for no cookie or a broken one, never an error", () => {
    for (const raw of [undefined, null, "", "not json", "%E0%A4%A", "[]", "null", "42", '"text"', "x".repeat(2001)]) {
      expect(readPrefill(raw)).toEqual({});
    }
  });

  it("drops anything that is not a short line of text", () => {
    expect(readPrefill(JSON.stringify({ name: 7, email: ["a@b.co"], phone: { n: 1 } }))).toEqual({});
    expect(readPrefill(JSON.stringify({ name: "x".repeat(81), phone: "1".repeat(31) }))).toEqual({});
    expect(readPrefill(JSON.stringify({ name: "  Sam\n  Edgar\t" }))).toEqual({ name: "Sam Edgar" });
  });

  it("drops an email or phone number that does not look like one, and keeps the rest", () => {
    expect(readPrefill(JSON.stringify({ ...typed, email: "not an email", phone: "call me" }))).toEqual({ name: typed.name });
  });

  it("ignores extra fields", () => {
    expect(readPrefill(JSON.stringify({ ...typed, town: "Arrowtown", market: "queenstown", ref: "ABC", admin: true }))).toEqual(typed);
  });
});
