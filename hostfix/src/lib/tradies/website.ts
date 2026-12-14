import { createECDH, createPrivateKey, createPublicKey, hkdfSync, sign, type KeyObject } from "node:crypto";
import { trades as tradeList } from "@config/trades";
import { audit } from "@/lib/audit";
import { AccountExistsError } from "@/lib/auth/users";
import { now } from "@/lib/clock";
import type { Db } from "@/lib/db/types";
import type { FileStore } from "@/lib/files/store";
import { normalisePhone } from "@/lib/phone";
import { saveInsuranceCertificate } from "./certificate";
import { createTradie, saveLicence, TRADIE_AGREEMENT_VERSION, TradieError, updateTradie, validTrades } from "./service";
import { reportFailure } from "@/lib/ops/failures";

/**
 * TRADIES WHO SIGNED UP ON THE WEBSITE, BROUGHT INTO THE APP (DECISIONS.md, 2026-12-01).
 *
 * The public tradie sign-up form (hostfix.co.nz/tradies/join) is a separate system with its own database. A tradie
 * who signs the agreement there and uploads their insurance certificate is saved THERE, and until this file existed
 * nothing brought them here: the founder could not see nine signed tradies in the app.
 *
 * How it works:
 *   1. The app asks the website for its signed tradies. The request is SIGNED with a private key only the app holds;
 *      the website checks the signature with the matching public key, which is not a secret. So there is no password
 *      shared between the two systems, and nobody else can read the list. The private key is never stored or typed
 *      anywhere: the app works it out from APP_SECRET each time (syncKeys), and gives the public half to anyone who
 *      asks at /api/website-sync-key. Changing APP_SECRET changes the key: put the new public key in the website's
 *      route (hostfix-landing/lovable/api-app-tradie-signups.ts) or the list stops loading.
 *   2. The admin Tradies page lists the ones not in the app yet. One tap brings one across.
 *   3. Coming across creates the tradie "waiting for approval" with everything they typed: trades, areas, days and
 *      hours, GST, licences, LBP number, insurer, policy number and expiry, and their certificate file. The agreement
 *      they signed on the website is recorded when it is the current version, so they are not asked to agree twice.
 *   4. Nothing is approved by this. A person still checks the insurance, the licence and the criminal record check.
 *
 * A tradie has ONE home town in the app and can also work in others (DECISIONS.md, 2026-12-06). One who ticked areas
 * in two towns has the town where they ticked the most as home and takes jobs in the other too, in the areas ticked.
 */

export const WEBSITE_SIGNUPS_URL = "https://hostfix.co.nz/api/app-tradie-signups";
/** The words that are signed, with the time on the end. The website checks the same words. */
export const SYNC_PURPOSE = "hostfix-app-sync:tradie-signups";

/** The website's area keys and the app's. They are not the same words (the website was built separately). */
export const WEBSITE_AREAS: Record<string, { market: string; key: string }> = {
  queenstown_central: { market: "queenstown", key: "queenstown-central" },
  frankton: { market: "queenstown", key: "frankton" },
  kelvin_heights: { market: "queenstown", key: "kelvin-heights" },
  jacks_point: { market: "queenstown", key: "jacks-point" },
  lake_hayes_shotover: { market: "queenstown", key: "lake-hayes" },
  arthurs_point: { market: "queenstown", key: "arthurs-point" },
  arrowtown: { market: "queenstown", key: "arrowtown" },
  gibbston: { market: "queenstown", key: "gibbston" },
  glenorchy: { market: "queenstown", key: "glenorchy" },
  wanaka_town: { market: "wanaka", key: "wanaka-town" },
  albert_town: { market: "wanaka", key: "albert-town" },
  hawea: { market: "wanaka", key: "hawea" },
  luggate: { market: "wanaka", key: "luggate" },
  cardrona: { market: "wanaka", key: "cardrona" },
};

export type WebsiteSignup = {
  id: string;
  signedAt: string;
  fullName: string;
  businessName: string | null;
  phone: string;
  email: string;
  gstRegistered: boolean;
  gstNumber: string | null;
  trades: string[];
  /** What they typed for "which towns". */
  towns: string;
  /** The areas they ticked, in the website's keys. Empty for the earliest sign-ups, from before the question existed. */
  areas: string[];
  workDays: string[];
  hoursFrom: number | null;
  hoursTo: number | null;
  licences: { trade: string; number: string; expiry: string }[];
  lbpNumber: string | null;
  insurer: string;
  policyNumber: string;
  insuranceExpiry: string;
  /** A link to their certificate that works for a few minutes. */
  insuranceUrl: string | null;
  /** They said they would send their criminal record check before a first job. */
  recordRequested: boolean;
  /** A link to the record check they uploaded, when they did. */
  recordUrl: string | null;
  agreementVersion: string;
  agreementSha256: string | null;
  signatureName: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function line(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}
function lines(value: unknown, max: number): string[] {
  return Array.isArray(value) ? value.map((item) => line(item, max)).filter(Boolean).slice(0, 40) : [];
}
function hour(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && value !== "" ? Number(value) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= 24 ? n : null;
}
function link(value: unknown): string | null {
  const text = typeof value === "string" ? value : "";
  try {
    return new URL(text).protocol === "https:" ? text : null;
  } catch {
    return null;
  }
}

/** Reads what the website sent. It is another system's text: anything that is not the right shape is dropped. */
export function parseSignups(body: unknown): WebsiteSignup[] {
  const rows = body && typeof body === "object" && Array.isArray((body as { signups?: unknown }).signups) ? (body as { signups: unknown[] }).signups : [];
  const out: WebsiteSignup[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    const id = line(row.id, 40);
    const fullName = line(row.full_name, 80);
    if (!UUID.test(id) || fullName.length < 2) continue;
    const licences = Array.isArray(row.licences)
      ? row.licences.flatMap((item) => {
          const licence = (item ?? {}) as Record<string, unknown>;
          const entry = { trade: line(licence.trade, 40), number: line(licence.number, 60), expiry: line(licence.expiry, 10) };
          return entry.trade && entry.number.length >= 2 && DATE.test(entry.expiry) ? [entry] : [];
        })
      : [];
    const expiry = line(row.insurance_expiry, 10);
    out.push({
      id,
      signedAt: Number.isNaN(Date.parse(line(row.signed_at, 40))) ? line(row.created_at, 40) : line(row.signed_at, 40),
      fullName,
      businessName: line(row.business_name, 120) || null,
      phone: line(row.phone, 40),
      email: line(row.email, 254).toLowerCase(),
      gstRegistered: row.gst_registered === true,
      gstNumber: line(row.gst_number, 20) || null,
      trades: lines(row.trades, 40),
      towns: line(row.towns, 300),
      areas: lines(row.areas, 40),
      workDays: lines(row.work_days, 10),
      hoursFrom: hour(row.hours_from),
      hoursTo: hour(row.hours_to),
      licences,
      lbpNumber: line(row.lbp_number, 30) || null,
      insurer: line(row.insurer, 120),
      policyNumber: line(row.policy_number, 80),
      insuranceExpiry: DATE.test(expiry) ? expiry : "",
      insuranceUrl: link(row.insurance_url),
      recordRequested: row.record_requested === true,
      recordUrl: link(row.record_url),
      agreementVersion: line(row.agreement_version, 40),
      agreementSha256: /^[0-9a-f]{64}$/.test(line(row.agreement_sha256, 64)) ? line(row.agreement_sha256, 64) : null,
      signatureName: line(row.signature_name, 80),
    });
  }
  return out;
}

export type SignupPlan = {
  /**
   * The town they are saved in. Null: they ticked no area and typed no town the app has open (a plumber in
   * Christchurch, say). They stay on the website's list until their town opens; they are never put in another town.
   */
  market: string | null;
  /** Other open towns where they ticked areas: they take jobs there too (DECISIONS.md, 2026-12-06). */
  also: string[];
  /** Their areas across those towns, in the app's keys. Null: every area of the town (they ticked none). */
  areas: string[] | null;
  /** Areas they ticked in a town the app has not opened, as the website named them: written in their notes. */
  elsewhere: string[];
  trades: string[];
  /** Trades the app does not know. */
  unknownTrades: string[];
  days: string[];
  /** Their mobile, ready to save. Null: it could not be read, and a person types it. */
  phone: string | null;
};

const WANAKA_WORDS = /w[aā]naka|h[aā]wea|albert town|luggate|cardrona/i;
const QUEENSTOWN_WORDS = /queenstown|arrowtown|frankton|jack'?s point|arth[ue]rs point|lake hayes|gibbston|glenorchy|kelvin/i;

/** Where a signed tradie goes and with what, worked out from what they typed. Changes nothing. */
export function planSignup(signup: WebsiteSignup, marketSlugs: readonly string[], country: "NZ" | "AU" = "NZ"): SignupPlan {
  const byMarket = new Map<string, string[]>();
  for (const key of signup.areas) {
    const area = WEBSITE_AREAS[key];
    if (!area || !marketSlugs.includes(area.market)) continue;
    byMarket.set(area.market, [...(byMarket.get(area.market) ?? []), area.key]);
  }
  let market: string | null = null;
  let areas: string[] | null = null;
  let also: string[] = [];
  if (byMarket.size > 0) {
    // The town where they ticked the most; the towns' own order settles a tie.
    const order = [...byMarket.keys()].sort((a, b) => byMarket.get(b)!.length - byMarket.get(a)!.length || marketSlugs.indexOf(a) - marketSlugs.indexOf(b));
    market = order[0]!;
    // Areas ticked in another open town make them a tradie there too (DECISIONS.md, 2026-12-06).
    also = order.slice(1);
    areas = order.flatMap((slug) => byMarket.get(slug)!);
  } else if (QUEENSTOWN_WORDS.test(signup.towns) && marketSlugs.includes("queenstown")) {
    market = "queenstown";
    // No boxes ticked (the earliest sign-ups) but they typed both towns: they take jobs in both, every area.
    if (WANAKA_WORDS.test(signup.towns) && marketSlugs.includes("wanaka")) also = ["wanaka"];
  } else if (WANAKA_WORDS.test(signup.towns) && marketSlugs.includes("wanaka")) {
    market = "wanaka";
  }
  // Areas ticked in a town the app has not opened: written in their notes, never put in another town.
  const elsewhere = signup.areas.filter((key) => WEBSITE_AREAS[key] && WEBSITE_AREAS[key]!.market !== market && !also.includes(WEBSITE_AREAS[key]!.market)).map((key) => key.replace(/_/g, " "));
  const trades = validTrades(signup.trades);
  const digits = signup.phone.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
  return {
    market,
    also,
    areas,
    elsewhere,
    trades,
    unknownTrades: signup.trades.filter((trade) => !trades.includes(trade)),
    days: signup.workDays.map((day) => day.toLowerCase().slice(0, 3)).filter((day) => ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].includes(day)),
    phone: normalisePhone(digits, country)?.e164 ?? null,
  };
}

/** The size of the P-256 group: a private key is a whole number from 1 to one less than this. */
const P256_ORDER = BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");

/**
 * The app's signing key for the website, worked out from APP_SECRET. The same secret always gives the same key, so
 * nothing is stored. `publicKey` is the half the website holds (SPKI, base64): it is not a secret.
 */
export function syncKeys(secret: string): { privateKey: KeyObject; publicKey: string } {
  let d = Buffer.alloc(32);
  for (let round = 0; ; round += 1) {
    d = Buffer.from(hkdfSync("sha256", secret, "", `hostfix website sync v1:${round}`, 32));
    const n = BigInt(`0x${d.toString("hex")}`);
    if (n > BigInt(0) && n < P256_ORDER) break; // Almost always the first try.
  }
  const curve = createECDH("prime256v1");
  curve.setPrivateKey(d);
  const point = curve.getPublicKey(); // 04, then x (32 bytes), then y (32 bytes).
  const privateKey = createPrivateKey({
    format: "jwk",
    key: { kty: "EC", crv: "P-256", d: d.toString("base64url"), x: point.subarray(1, 33).toString("base64url"), y: point.subarray(33, 65).toString("base64url") },
  });
  return { privateKey, publicKey: createPublicKey(privateKey).export({ format: "der", type: "spki" }).toString("base64") };
}

/** The two headers that prove a request came from the app. `secret` is APP_SECRET. */
export function syncHeaders(secret: string, at: Date): Record<string, string> {
  const time = String(Math.floor(at.getTime() / 1000));
  const { privateKey } = syncKeys(secret);
  // "ieee-p1363" is the plain r-then-s form a browser-style check (WebCrypto, which the website runs) expects.
  const signature = sign("sha256", Buffer.from(`${SYNC_PURPOSE}:${time}`), { key: privateKey, dsaEncoding: "ieee-p1363" });
  return { "x-hostfix-time": time, "x-hostfix-signature": signature.toString("base64url") };
}

export type Fetcher = (url: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<Response>;

export type SignupList = { ok: true; signups: WebsiteSignup[] } | { ok: false; reason: string };

/** Asks the website for its signed tradies. Never throws: a problem comes back as words for the screen. */
export async function fetchWebsiteSignups(key: string | null | undefined, fetcher: Fetcher = fetch): Promise<SignupList> {
  if (!key) return { ok: false, reason: "The link to the website's sign-up form is not switched on yet (WEBSITE_SIGNUPS and APP_SECRET, in SETUP.md)." };
  try {
    const response = await fetcher(WEBSITE_SIGNUPS_URL, { headers: syncHeaders(key, now()), signal: AbortSignal.timeout(8000) });
    if (!response.ok) return { ok: false, reason: `The website did not send its sign-ups just now (it answered ${response.status}). Try again in a minute.` };
    return { ok: true, signups: parseSignups(await response.json()) };
  } catch (error) {
    await reportFailure({ area: "Website sign-ups", what: "Reading the website's tradie sign-ups failed", effect: "Admin could not load tradies who signed up on hostfix.co.nz.", error });
    return { ok: false, reason: "The website could not be reached just now. Try again in a minute." };
  }
}

/** The website sign-ups that are already tradies here: sign-up id to tradie id. */
export async function importedSignups(db: Db): Promise<Map<string, string>> {
  const rows = await db.query<{ id: string; website_signup_id: string }>("select id, website_signup_id from public.tradies where website_signup_id is not null");
  return new Map(rows.map((row) => [row.website_signup_id, row.id]));
}

const MAX_CERTIFICATE_BYTES = 4 * 1024 * 1024;

async function fetchCertificate(url: string, fetcher: Fetcher): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  try {
    const response = await fetcher(url, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_CERTIFICATE_BYTES) return null;
    // The file says what it is by its first bytes; the website's label is not trusted.
    const contentType = bytes[0] === 0x25 && bytes[1] === 0x50 ? "application/pdf" : bytes[0] === 0xff && bytes[1] === 0xd8 ? "image/jpeg" : bytes[0] === 0x89 && bytes[1] === 0x50 ? "image/png" : "";
    return contentType ? { bytes, contentType } : null;
  } catch {
    return null;
  }
}

export type ImportResult =
  | { ok: true; tradieId: string; already: boolean; notes: string[] }
  | { ok: false; reason: string };

/**
 * Brings one signed tradie into the app, waiting for approval. Safe to press twice: the second time finds the same
 * tradie. `notes` lists anything that did not come across, in words for the person who pressed the button.
 */
export async function importSignup(
  db: Db,
  files: FileStore | null,
  signup: WebsiteSignup,
  markets: readonly { slug: string; country: "NZ" | "AU" }[],
  actor: string,
  fetcher: Fetcher = fetch,
): Promise<ImportResult> {
  const before = (await importedSignups(db)).get(signup.id);
  if (before) return { ok: true, tradieId: before, already: true, notes: [] };

  const plan = planSignup(signup, markets.map((market) => market.slug), markets[0]?.country ?? "NZ");
  if (!plan.market) {
    return { ok: false, reason: `${signup.fullName} is outside the towns open in the app (they typed: ${signup.towns || "no town"}). They stay on the website's list until their town opens.` };
  }
  const market = plan.market;
  if (!plan.phone) return { ok: false, reason: `${signup.fullName}'s mobile number ("${signup.phone}") could not be read. Add them by hand with "Add a tradie", with the right number.` };
  if (plan.trades.length === 0) return { ok: false, reason: `${signup.fullName} chose no trade the app knows (${signup.trades.join(", ") || "none"}). Add them by hand with "Add a tradie".` };

  const notes: string[] = [];
  let tradieId: string;
  try {
    const created = await createTradie(db, {
      name: signup.fullName, phone: plan.phone, email: signup.email || null, market,
      businessName: signup.businessName ?? signup.fullName, trades: plan.trades, daysAvailable: plan.days,
      hoursFrom: signup.hoursFrom, hoursTo: signup.hoursTo,
      gstRegistered: signup.gstRegistered, gstNumber: signup.gstNumber, lbpNumber: signup.lbpNumber,
      licences: [], areas: plan.areas, alsoMarkets: plan.also,
    });
    tradieId = created.tradieId;
  } catch (error) {
    if (error instanceof AccountExistsError) {
      return { ok: false, reason: `${signup.fullName} was not brought in: someone with that mobile or email already has an account in the app. Find them in the tradie list.` };
    }
    if (error instanceof TradieError) return { ok: false, reason: `${signup.fullName} was not brought in. ${error.message}` };
    throw error;
  }

  // What links them to the website sign-up, the agreement they signed there, and a note of what they typed.
  const sameAgreement = signup.agreementVersion === TRADIE_AGREEMENT_VERSION && !Number.isNaN(Date.parse(signup.signedAt));
  const about = [
    `Signed up on the website ${signup.signedAt.slice(0, 10)}${signup.signatureName ? `, signing as "${signup.signatureName}"` : ""}.`,
    signup.towns ? `Towns they typed: ${signup.towns}.` : "",
    plan.also.length > 0 ? `They ticked areas in ${plan.also.length + 1} towns, so they take jobs in each (home town: ${market}; also: ${plan.also.join(", ")}).` : "",
    plan.elsewhere.length > 0 ? `They also ticked areas in a town the app has not opened (${plan.elsewhere.join(", ")}).` : "",
    plan.unknownTrades.length > 0 ? `They also chose: ${plan.unknownTrades.join(", ")}.` : "",
    signup.recordUrl ? "Criminal record check: uploaded with their sign-up." : signup.recordRequested ? "Criminal record check: they will send it before their first job." : "",
  ].filter(Boolean).join(" ");
  await db.tx(async (tx) => {
    await tx.query(
      `update public.tradies set website_signup_id = $2::uuid, notes = $3,
              agreement_version = case when $4 then $5 else agreement_version end,
              agreed_at = case when $4 then $6::timestamptz else agreed_at end
        where id = $1::uuid`,
      [tradieId, signup.id, about, sameAgreement, TRADIE_AGREEMENT_VERSION, sameAgreement ? new Date(signup.signedAt).toISOString() : null],
    );
    await audit(tx, {
      actor, action: "tradie.brought_in_from_website", entity: "tradie", entityId: tradieId,
      detail: { signupId: signup.id, market, agreementVersion: signup.agreementVersion, agreementSha256: signup.agreementSha256, signedAt: signup.signedAt, agreementRecorded: sameAgreement },
    });
  });
  if (!sameAgreement) notes.push(`They signed the ${signup.agreementVersion || "earlier"} agreement, not the current one, so the app will ask them to agree again.`);

  if (signup.insurer && signup.policyNumber && signup.insuranceExpiry) {
    await updateTradie(db, tradieId, { insurer: signup.insurer, insurancePolicyNumber: signup.policyNumber, insuranceExpiresOn: signup.insuranceExpiry }, actor);
  } else {
    notes.push("Their insurance details were not complete. Add them on their page.");
  }

  for (const licence of signup.licences) {
    if (!plan.trades.includes(licence.trade)) continue;
    try {
      await saveLicence(db, tradieId, { trade: licence.trade, licenceNumber: licence.number, expiresOn: licence.expiry }, actor);
    } catch (error) {
      if (!(error instanceof TradieError)) throw error;
      notes.push(`Their ${tradeList.find((trade) => trade.key === licence.trade)?.label.toLowerCase() ?? licence.trade} licence did not come across. Add it on their page.`);
    }
  }

  const certificate = signup.insuranceUrl ? await fetchCertificate(signup.insuranceUrl, fetcher) : null;
  const saved = certificate ? await saveInsuranceCertificate(db, files, { tradieId }, { ...certificate, uploadedBy: actor, actor }) : null;
  if (!saved?.ok) notes.push("Their insurance certificate did not come across. Add it on their page (it is in the email you got when they signed).");

  return { ok: true, tradieId, already: false, notes };
}

/** APP_SECRET when the link to the website is switched on (WEBSITE_SIGNUPS=on), else null. `read` is the app's env(). */
export function websiteSyncSecret(read: (name: string) => string | undefined): string | null {
  const secret = read("APP_SECRET");
  return read("WEBSITE_SIGNUPS") === "on" && secret && secret.length >= 32 ? secret : null;
}
