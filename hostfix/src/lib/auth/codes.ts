import { safeEqual, sha256Hex } from "@/lib/auth/signing";
import { addMinutes, now } from "@/lib/clock";
import type { Db } from "@/lib/db/types";
import { randomDigits, randomToken } from "@/lib/ids";
import type { Pending } from "./pending";
import type { Identifier } from "./users";

/**
 * SIGN-IN CODES. Nobody has a password. To sign in you type your email or
 * mobile, and a six-digit code is sent there. The code works once, for ten
 * minutes, and five wrong guesses kill it.
 *
 * Only a fingerprint of the code is stored, mixed with the app's secret, so
 * the database alone cannot be used to sign in as anyone.
 *
 * A code sent by email also comes with a tap-to-sign-in link (DECISIONS.md,
 * 2026-12-04). The link and the code are one sign-in: using either one uses
 * up both, and they run out together. The link remembers where the person was
 * going (and, for a new owner, their sign-up details), so it works in any
 * browser, including the one inside an email app that never saw the sign-in
 * page.
 */

export const CODE_MINUTES = 10;
export const MAX_ATTEMPTS = 5;
/** At most this many codes to one address in the window below. */
export const CODES_PER_WINDOW = 5;
export const CODE_WINDOW_MINUTES = 15;

function fingerprint(secret: string, identifier: string, code: string): string {
  return sha256Hex(`signin|${secret}|${identifier}|${code}`);
}

function linkFingerprint(secret: string, token: string): string {
  return sha256Hex(`signin-link|${secret}|${token}`);
}

/** What a sign-in link carries besides who it is for. */
export type LinkNext = Pick<Pending, "purpose" | "next" | "signUp">;

export type CodeIssue =
  | { ok: true; code: string; expiresAt: Date; linkToken: string | null }
  | { ok: false; reason: "too_many" };

/**
 * Makes a new code for this email or mobile. Any earlier unused code (and its
 * link) stops working. With `link`, a tap-to-sign-in link is made as well.
 */
export async function issueCode(db: Db, secret: string, identifier: Identifier, link?: LinkNext): Promise<CodeIssue> {
  const at = now();
  return db.tx(async (tx) => {
    const recent = await tx.query<{ count: number }>(
      "select count(*) as count from public.sign_in_codes where identifier = $1 and created_at > $2::timestamptz",
      [identifier.value, addMinutes(at, -CODE_WINDOW_MINUTES).toISOString()],
    );
    if (Number(recent[0]?.count ?? 0) >= CODES_PER_WINDOW) return { ok: false, reason: "too_many" };

    await tx.query("update public.sign_in_codes set used_at = $2::timestamptz where identifier = $1 and used_at is null", [
      identifier.value,
      at.toISOString(),
    ]);
    const code = randomDigits(6);
    const expiresAt = addMinutes(at, CODE_MINUTES);
    const linkToken = link ? randomToken(24) : null;
    await tx.query(
      `insert into public.sign_in_codes (created_at, identifier, channel, code_hash, expires_at, link_hash, link_next)
       values ($1::timestamptz, $2, $3, $4, $5::timestamptz, $6, $7::jsonb)`,
      [
        at.toISOString(),
        identifier.value,
        identifier.kind === "email" ? "email" : "sms",
        fingerprint(secret, identifier.value, code),
        expiresAt.toISOString(),
        linkToken ? linkFingerprint(secret, linkToken) : null,
        link ? JSON.stringify({ purpose: link.purpose, next: link.next, ...(link.signUp ? { signUp: link.signUp } : {}) }) : null,
      ],
    );
    return { ok: true, code, expiresAt, linkToken };
  });
}

export type CodeCheck = { ok: true } | { ok: false; reason: "wrong" | "expired" | "too_many" };

/** Checks a typed code. A correct code is used up. A wrong one counts against the limit. */
export async function checkCode(db: Db, secret: string, identifier: Identifier, typed: string): Promise<CodeCheck> {
  const code = typed.replace(/\D/g, "");
  const at = now();
  return db.tx(async (tx) => {
    const rows = await tx.query<{ id: string; code_hash: string; expires_at: Date; attempts: number }>(
      `select id, code_hash, expires_at, attempts from public.sign_in_codes
        where identifier = $1 and used_at is null
        order by created_at desc limit 1
        for update`,
      [identifier.value],
    );
    const row = rows[0];
    if (!row || new Date(row.expires_at).getTime() <= at.getTime()) return { ok: false, reason: "expired" };
    if (row.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "too_many" };

    if (code.length !== 6 || !safeEqual(row.code_hash, fingerprint(secret, identifier.value, code))) {
      await tx.query("update public.sign_in_codes set attempts = attempts + 1 where id = $1::uuid", [row.id]);
      return { ok: false, reason: row.attempts + 1 >= MAX_ATTEMPTS ? "too_many" : "wrong" };
    }
    await tx.query("update public.sign_in_codes set used_at = $2::timestamptz where id = $1::uuid", [row.id, at.toISOString()]);
    return { ok: true };
  });
}

export type LinkCheck =
  | { ok: true; identifier: Identifier; link: LinkNext }
  | { ok: false; reason: "expired" | "used" | "unknown" };

type LinkRow = { id: string; identifier: string; channel: string; expires_at: Date; attempts: number; used_at: Date | null; link_next: LinkNext | string | null };

function readLink(row: LinkRow | undefined, at: Date): LinkCheck {
  if (!row) return { ok: false, reason: "unknown" };
  if (row.used_at) return { ok: false, reason: "used" };
  if (new Date(row.expires_at).getTime() <= at.getTime() || row.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "expired" };
  const raw = typeof row.link_next === "string" ? (JSON.parse(row.link_next) as LinkNext) : row.link_next;
  if (!raw || (raw.purpose !== "sign_in" && raw.purpose !== "owner_sign_up")) return { ok: false, reason: "unknown" };
  return {
    ok: true,
    identifier: { kind: row.channel === "sms" ? "phone" : "email", value: row.identifier },
    link: { purpose: raw.purpose, next: raw.next ?? null, ...(raw.signUp ? { signUp: raw.signUp } : {}) },
  };
}

/**
 * Looks at a sign-in link WITHOUT using it up. The page a link opens calls
 * this, then asks the person to tap once more. That second tap matters: some
 * email services open every link in an email to check it for viruses, and if
 * opening the link signed you in, that check would use it up before you could.
 */
export async function peekLink(db: Db, secret: string, token: string): Promise<LinkCheck> {
  if (!/^[A-Za-z0-9]{10,64}$/.test(token)) return { ok: false, reason: "unknown" };
  const rows = await db.query<LinkRow>(
    "select id, identifier, channel, expires_at, attempts, used_at, link_next from public.sign_in_codes where link_hash = $1",
    [linkFingerprint(secret, token)],
  );
  return readLink(rows[0], now());
}

/** Uses a sign-in link up. It works once, and the code sent with it stops working too. */
export async function spendLink(db: Db, secret: string, token: string): Promise<LinkCheck> {
  if (!/^[A-Za-z0-9]{10,64}$/.test(token)) return { ok: false, reason: "unknown" };
  const at = now();
  return db.tx(async (tx) => {
    const rows = await tx.query<LinkRow>(
      `select id, identifier, channel, expires_at, attempts, used_at, link_next from public.sign_in_codes
        where link_hash = $1 for update`,
      [linkFingerprint(secret, token)],
    );
    const result = readLink(rows[0], at);
    if (result.ok) await tx.query("update public.sign_in_codes set used_at = $2::timestamptz where id = $1::uuid", [rows[0]!.id, at.toISOString()]);
    return result;
  });
}

/** Clears out codes that can no longer be used. Run by the timer. */
export async function purgeOldCodes(db: Db): Promise<void> {
  await db.query("delete from public.sign_in_codes where created_at < $1::timestamptz", [addMinutes(now(), -24 * 60).toISOString()]);
}
