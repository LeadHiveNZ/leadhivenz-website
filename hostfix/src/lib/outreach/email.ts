/**
 * EMAILS WRITTEN TO ONE PERSON BY HAND (an owner who enquired, a tradie who put their hand up).
 *
 * THE RULE: A PERSON NEVER SEES A WEB ADDRESS IN ONE OF OUR EMAILS. THEY SEE A BUTTON WITH WORDS ON IT.
 *
 * Why (30 Nov 2026): a plain-text email with "https://app.hostfix.co.nz/sign-up" in it reached an owner on
 * Hotmail as "https://aus01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fapp.hostfix..." and three more
 * lines of code. Outlook and Hotmail rewrite every address in an email so they can check it when it is tapped.
 * In plain text the rewritten address is what the person reads, and it looks like spam. In an HTML email the
 * rewriting happens behind the button, where nobody sees it. Gmail's draft tool does the same kind of rewriting
 * (a google.com/url link that stops working after a day), so links are never put through a Gmail draft either:
 * these emails go out through the email service (Resend) as HTML.
 *
 * So every email here is HTML with one button, plus a plain-text copy that is only shown by the rare mail
 * program that cannot show HTML. No pictures (many mail programs hide them), no tracking, nothing that changes
 * the link.
 *
 * Self-contained on purpose (no imports), so scripts/outreach-email.ts can run it with plain Node.
 */

/** The brand's colours, the same values as config/brand.ts. */
const COLOURS = { brand: "#3b1e3f", ink: "#24122a", muted: "#6a5b70", line: "#e2d9e6", sand: "#f7f2ea" };

export type OutreachEmail = {
  /** "Hi George," */
  greeting: string;
  /** Paragraphs before the button. Plain words: no web addresses. */
  before: string[];
  /** The one thing we want them to do. */
  button: { label: string; url: string };
  /** Paragraphs after the button. Plain words: no web addresses. */
  after?: string[];
  /** "Cheers," or nothing. */
  signOff?: string;
  /** Who it is from, one line each. Defaults to Joe at HostFix. */
  signature?: string[];
};

export class OutreachEmailError extends Error {}

const DEFAULT_SIGNATURE = ["Joe Ingram", "HostFix", "hello@hostfix.co.nz"];
/** Only our own pages are ever linked: a typo cannot send someone somewhere else. */
const OUR_HOSTS = new Set(["hostfix.co.nz", "www.hostfix.co.nz", "app.hostfix.co.nz"]);

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** True when text carries something a mail program would turn into a link, or that reads as an address. */
export function looksLikeAddress(text: string): boolean {
  return /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:co\.nz|nz|com|app|io)\//i.test(text);
}

/** The address with the "https://" taken off: how it is written in the plain-text copy. */
function shortAddress(url: URL): string {
  return `${url.host}${url.pathname === "/" ? "" : url.pathname}${url.search}`;
}

/** Builds the email. Refuses anything that would put a raw web address in front of the reader. */
export function outreachEmail(input: OutreachEmail): { html: string; text: string } {
  let url: URL;
  try {
    url = new URL(input.button.url);
  } catch {
    throw new OutreachEmailError(`The button's link is not a web address: ${input.button.url}`);
  }
  if (url.protocol !== "https:" || !OUR_HOSTS.has(url.host)) throw new OutreachEmailError(`The button may only link to a HostFix page, not ${url.host || input.button.url}.`);
  const label = input.button.label.trim();
  if (label === "" || label.length > 40) throw new OutreachEmailError("The button needs a short label (1 to 40 characters).");
  const after = input.after ?? [];
  const signature = input.signature ?? DEFAULT_SIGNATURE;
  for (const words of [input.greeting, label, input.signOff ?? "", ...input.before, ...after]) {
    if (looksLikeAddress(words)) throw new OutreachEmailError(`Take the web address out of this text and let the button carry it: "${words.slice(0, 80)}"`);
  }

  const paragraph = (words: string) => `<p style="margin:0 0 16px">${escapeHtml(words).replace(/\n/g, "<br>")}</p>`;
  const href = escapeHtml(url.toString());
  // A table, because that is the only button every mail program (old Outlook included) draws properly.
  const button =
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 22px"><tr>` +
    `<td align="center" bgcolor="${COLOURS.brand}" style="border-radius:999px;background:${COLOURS.brand}">` +
    `<a href="${href}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:16px;font-weight:700;line-height:1.2;color:#ffffff;text-decoration:none;border-radius:999px">${escapeHtml(label)}</a>` +
    `</td></tr></table>`;
  const html =
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>` +
    `<body style="margin:0;padding:0;background:#ffffff">` +
    `<div style="max-width:560px;margin:0;padding:24px 20px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.55;color:${COLOURS.ink}">` +
    `<p style="margin:0 0 22px;font-size:20px;font-weight:800;letter-spacing:-0.01em;color:${COLOURS.brand}">HostFix</p>` +
    paragraph(input.greeting) +
    input.before.map(paragraph).join("") +
    button +
    after.map(paragraph).join("") +
    (input.signOff ? paragraph(input.signOff) : "") +
    `<p style="margin:0;padding-top:16px;border-top:1px solid ${COLOURS.line};font-size:14px;line-height:1.5;color:${COLOURS.muted}">${signature.map(escapeHtml).join("<br>")}</p>` +
    `</div></body></html>`;

  const text = [input.greeting, ...input.before, `${label}: ${shortAddress(url)}`, ...after, ...(input.signOff ? [input.signOff] : []), signature.join("\n")].join("\n\n");
  return { html, text };
}
