import { describe, expect, it } from "vitest";
import { looksLikeAddress, outreachEmail, OutreachEmailError } from "@/lib/outreach/email";

/**
 * Emails written to one person (src/lib/outreach/email.ts). The rule: the reader sees a button with words on it,
 * never a web address. A plain-text address reached a Hotmail owner as four lines of "safelinks" code (30 Nov 2026).
 */
describe("an email to one owner or tradie", () => {
  const owner = {
    greeting: "Hi George,",
    before: ["Joe from HostFix here.", "You can now set up your account and add your 2 properties."],
    button: { label: "Set up my account", url: "https://app.hostfix.co.nz/sign-up" },
    after: ["It takes about 2 minutes. It's free, and no card is needed yet."],
  };

  /** What a person reads: the HTML with every tag taken out. */
  const seen = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

  it("puts the link behind a button and never in the words a person reads", () => {
    const { html } = outreachEmail(owner);
    expect(html).toContain('<a href="https://app.hostfix.co.nz/sign-up"');
    expect(html.match(/href=/g)).toHaveLength(1);
    expect(seen(html)).toContain("Set up my account");
    expect(seen(html)).not.toMatch(/https?:|app\.hostfix|www\./);
    expect(seen(html)).toContain("Hi George,");
    expect(seen(html)).toContain("Joe Ingram HostFix hello@hostfix.co.nz");
  });

  it("has no pictures and no tracking, so nothing can be hidden or rewritten by us", () => {
    const { html } = outreachEmail(owner);
    expect(html).not.toMatch(/<img|<script|utm_|google\.com\/url/i);
  });

  it("gives a plain-text copy with the short address, for the rare mail program that shows no HTML", () => {
    const { text } = outreachEmail(owner);
    expect(text).toContain("Set up my account: app.hostfix.co.nz/sign-up");
    expect(text).not.toContain("https://");
    expect(text.startsWith("Hi George,\n\nJoe from HostFix here.")).toBe(true);
  });

  it("refuses a web address typed into the words, wherever it is", () => {
    for (const words of ["Go to https://app.hostfix.co.nz/sign-up", "It's at hostfix.co.nz/tradies/join", "See www.hostfix.co.nz"]) {
      expect(looksLikeAddress(words)).toBe(true);
      expect(() => outreachEmail({ ...owner, before: [words] })).toThrow(OutreachEmailError);
      expect(() => outreachEmail({ ...owner, after: [words] })).toThrow(OutreachEmailError);
    }
    // An email address and ordinary words with a full stop are fine.
    expect(looksLikeAddress("Reply to hello@hostfix.co.nz. It takes 2 minutes.")).toBe(false);
  });

  it("only links to our own pages, over https", () => {
    for (const url of ["https://example.com/sign-up", "http://app.hostfix.co.nz/sign-up", "https://app.hostfix.co.nz.evil.example/x", "not a link"]) {
      expect(() => outreachEmail({ ...owner, button: { label: "Go", url } })).toThrow(OutreachEmailError);
    }
    expect(() => outreachEmail({ ...owner, button: { label: "Finish my sign-up", url: "https://hostfix.co.nz/tradies/join" } })).not.toThrow();
  });

  it("needs a short label on the button", () => {
    expect(() => outreachEmail({ ...owner, button: { ...owner.button, label: " " } })).toThrow(OutreachEmailError);
    expect(() => outreachEmail({ ...owner, button: { ...owner.button, label: "x".repeat(41) } })).toThrow(OutreachEmailError);
  });

  it("escapes anything typed, so a name cannot break the email", () => {
    const { html } = outreachEmail({ ...owner, greeting: 'Hi <b>Sam</b> & "Co",' });
    expect(html).toContain("Hi &lt;b&gt;Sam&lt;/b&gt; &amp; &quot;Co&quot;,");
  });
});
