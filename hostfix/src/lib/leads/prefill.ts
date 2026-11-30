/**
 * DETAILS CARRIED FROM THE PUBLIC PAGE TO THE SIGN-UP FORM, SO NOBODY TYPES THEM TWICE.
 *
 * The public landing page (hostfix.co.nz, hosted separately) asks an owner for their name, mobile and email,
 * among other things. When that form is sent it leaves a small cookie for the whole site (`.hostfix.co.nz`), kept 30 minutes,
 * holding only those three things as the person just typed them. The sign-up page here reads it to fill in its boxes: the owner checks
 * them and taps Continue. Nothing is saved from it until they send the sign-up form themselves.
 *
 * The cookie is written by a page we do not control the visitor's browser on, so it is read as untrusted text:
 * only short plain strings are kept, and anything else is ignored. A broken cookie means empty boxes, never an error.
 */

export const PREFILL_COOKIE = "hf_prefill";

export type Prefill = { name?: string; email?: string; phone?: string };

const LIMITS: Record<keyof Prefill, number> = { name: 80, email: 254, phone: 30 };

/** One short line of ordinary text, or nothing. */
function clean(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  // Control characters (new lines, tabs and the like) never belong in a name, an email or a phone number.
  const text = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (text === "" || text.length > max) return undefined;
  return text;
}

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** What the cookie says, made safe. Takes the value as stored or still percent-encoded. */
export function readPrefill(raw: string | undefined | null): Prefill {
  if (!raw || raw.length > 2000) return {};
  let parsed = parse(raw);
  if (parsed === null) {
    try {
      parsed = parse(decodeURIComponent(raw));
    } catch {
      return {};
    }
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const source = parsed as Record<string, unknown>;
  const result: Prefill = {};
  const name = clean(source.name, LIMITS.name);
  const email = clean(source.email, LIMITS.email);
  const phone = clean(source.phone, LIMITS.phone);
  if (name) result.name = name;
  // The sign-up form checks these properly when it is sent. Here they only have to look like the right kind of thing.
  if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) result.email = email;
  if (phone && /^[0-9+()\s-]+$/.test(phone)) result.phone = phone;
  return result;
}
