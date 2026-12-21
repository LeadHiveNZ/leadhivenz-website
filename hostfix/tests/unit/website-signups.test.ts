import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setTestNow } from "@/lib/clock";
import type { FileStore } from "@/lib/files/store";
import { listMarkets } from "@/lib/markets/store";
import { listInsuranceCertificates } from "@/lib/tradies/certificate";
import { getTradie, listLicences, TRADIE_AGREEMENT_VERSION } from "@/lib/tradies/service";
import { fetchWebsiteSignups, importedSignups, importSignup, parseSignups, planSignup, SYNC_PURPOSE, syncHeaders, syncKeys, websiteSyncSecret, type Fetcher } from "@/lib/tradies/website";
import { testDb } from "./db";
import { MONDAY_10AM } from "./factory";

/**
 * TRADIES WHO SIGNED UP ON THE WEBSITE, BROUGHT INTO THE APP (DECISIONS.md, 2026-12-01; src/lib/tradies/website.ts).
 * The website is a separate system: the app asks it, with a signed request, and brings each signed tradie in
 * "waiting for approval" with everything they typed and their certificate.
 */

const t = testDb();
beforeEach(() => setTestNow(MONDAY_10AM));
afterEach(() => setTestNow(null));

const SLUGS = ["queenstown", "wanaka"];

/** A sign-up as the website sends it: its own column names and its own area keys. */
function row(patch: Record<string, unknown> = {}) {
  return {
    id: "ecdcee0c-7311-4755-a2cc-49986f5418e3", created_at: "2026-11-30T04:04:07Z", signed_at: "2026-11-30T04:04:06.607+00:00",
    full_name: "Sam Sparks", business_name: "Sparks Electrical Limited", phone: "021 555 0142", email: "Sam@Example.com",
    gst_registered: true, gst_number: "123456789", trades: ["electrician"], towns: "Queenstown and Wanaka",
    areas: ["queenstown_central", "frankton", "lake_hayes_shotover", "wanaka_town", "hawea"],
    work_days: ["Mon", "Tue", "Wed", "Thu", "Fri"], hours_from: 7, hours_to: 19,
    licences: [{ trade: "electrician", number: "EW142692", expiry: "2028-10-30" }], lbp_number: null,
    insurer: "DUAL", policy_number: "PB/08314", insurance_expiry: "2027-11-25", insurance_url: "https://files.example/insurance.pdf",
    record_requested: true, record_url: null,
    agreement_version: TRADIE_AGREEMENT_VERSION, agreement_sha256: "2d811eabee5b8049ee90a0cb61535cb066c94fd467b068c8c6a81debe0bd7139", signature_name: "Sam Sparks",
    ...patch,
  };
}
const one = (patch: Record<string, unknown> = {}) => parseSignups({ signups: [row(patch)] })[0]!;

function memoryFiles(): FileStore & { kept: Map<string, Uint8Array> } {
  const kept = new Map<string, Uint8Array>();
  return { kind: "disk", kept, async put(key, bytes) { kept.set(key, bytes); }, async get(key) { return kept.get(key) ?? null; }, async remove(keys) { keys.forEach((key) => kept.delete(key)); } };
}
const PDF = new TextEncoder().encode("%PDF-1.4 a certificate of currency");
const pdfFetcher: Fetcher = async () => new Response(PDF, { status: 200, headers: { "content-type": "text/plain" } });

describe("reading what the website sends", () => {
  it("keeps a well-formed sign-up and tidies it", () => {
    const signup = one();
    expect(signup).toMatchObject({ fullName: "Sam Sparks", email: "sam@example.com", insuranceExpiry: "2027-11-25", hoursFrom: 7, hoursTo: 19, recordRequested: true });
    expect(signup.licences).toEqual([{ trade: "electrician", number: "EW142692", expiry: "2028-10-30" }]);
  });

  it("drops anything that is not the right shape, and never throws", () => {
    for (const body of [null, "text", 7, {}, { signups: "no" }, { signups: [null, 4, {}, { id: "not-an-id", full_name: "X Y" }, { id: row().id, full_name: "" }] }]) {
      expect(parseSignups(body)).toEqual([]);
    }
    const signup = one({ insurance_url: "http://plain.example/file.pdf", insurance_expiry: "next year", licences: [{ trade: "electrician", number: "E1", expiry: "soon" }, "junk"], hours_from: 99 });
    expect(signup).toMatchObject({ insuranceUrl: null, insuranceExpiry: "", licences: [], hoursFrom: null });
  });
});

describe("where a signed tradie goes", () => {
  it("has the town where they ticked the most areas as home, and the other town as well (DECISIONS.md, 2026-12-06)", () => {
    const plan = planSignup(one(), SLUGS);
    expect(plan.market).toBe("queenstown");
    expect(plan.also).toEqual(["wanaka"]);
    expect(plan.areas).toEqual(["queenstown-central", "frankton", "lake-hayes", "wanaka-town", "hawea"]);
    expect(plan.elsewhere).toEqual([]);
    // With only Queenstown open in the app, the Wānaka ticks are a note and nothing more.
    expect(planSignup(one(), ["queenstown"])).toMatchObject({ market: "queenstown", also: [], areas: ["queenstown-central", "frankton", "lake-hayes"], elsewhere: ["wanaka town", "hawea"] });
    expect(plan.days).toEqual(["mon", "tue", "wed", "thu", "fri"]);
    expect(plan.phone).toBe("+64215550142");
  });

  it("is Wānaka for someone who only ticked there, or only typed a Wānaka town", () => {
    expect(planSignup(one({ areas: ["wanaka_town", "albert_town", "cardrona"] }), SLUGS)).toMatchObject({ market: "wanaka", areas: ["wanaka-town", "albert-town", "cardrona"], elsewhere: [] });
    // The earliest sign-ups were not asked for areas: every area of the town they typed.
    expect(planSignup(one({ areas: [], towns: "Lake Hāwea" }), SLUGS)).toMatchObject({ market: "wanaka", areas: null });
    // Typed both towns: home in Queenstown and takes Wānaka jobs too, every area of each.
    expect(planSignup(one({ areas: [], towns: "Queenstown, arrowtown, cromwell, wanaka" }), SLUGS)).toMatchObject({ market: "queenstown", also: ["wanaka"], areas: null });
    expect(planSignup(one({ areas: [], towns: "Queenstown / Arrowtown" }), SLUGS)).toMatchObject({ market: "queenstown", also: [], areas: null });
    // A tradie somewhere the app has not opened is never put in another town.
    for (const towns of ["", "Christchurch", "Auckland, North Shore", "Dunedin and Mosgiel"]) {
      expect(planSignup(one({ areas: [], towns }), SLUGS)).toMatchObject({ market: null, areas: null });
    }
  });

  it("reads a mobile typed badly, and names a trade the app does not know", () => {
    expect(planSignup(one({ phone: "+-642102236631" }), SLUGS).phone).toBe("+642102236631");
    expect(planSignup(one({ phone: "0272044777" }), SLUGS).phone).toBe("+64272044777");
    expect(planSignup(one({ phone: "call me" }), SLUGS).phone).toBeNull();
    expect(planSignup(one({ trades: ["handyman", "builder", "tiler"] }), SLUGS)).toMatchObject({ trades: ["handyman", "builder"], unknownTrades: ["tiler"] });
  });
});

describe("the signed request to the website", () => {
  const key = "an-app-secret-of-at-least-thirty-two-characters";

  it("works its key out from the app's secret: the same secret gives the same key, another secret another key", () => {
    expect(syncKeys(key).publicKey).toBe(syncKeys(key).publicKey);
    expect(syncKeys(key).publicKey).not.toBe(syncKeys(`${key}!`).publicKey);
    expect(syncKeys(key).publicKey).toMatch(/^MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE[A-Za-z0-9+/]{86}==$/);
  });

  it("is only switched on by WEBSITE_SIGNUPS=on with a proper APP_SECRET", () => {
    const read = (values: Record<string, string>) => (name: string) => values[name];
    expect(websiteSyncSecret(read({ APP_SECRET: key, WEBSITE_SIGNUPS: "on" }))).toBe(key);
    expect(websiteSyncSecret(read({ APP_SECRET: key }))).toBeNull();
    expect(websiteSyncSecret(read({ APP_SECRET: "short", WEBSITE_SIGNUPS: "on" }))).toBeNull();
    expect(websiteSyncSecret(read({ WEBSITE_SIGNUPS: "on" }))).toBeNull();
  });

  it("is one the website's own kind of check accepts, and only for that minute's words", async () => {
    const headers = syncHeaders(key, MONDAY_10AM);
    expect(headers["x-hostfix-time"]).toBe(String(Math.floor(MONDAY_10AM.getTime() / 1000)));
    // The website checks with WebCrypto and the public key: do exactly that here.
    const publicKey = await webcrypto.subtle.importKey("spki", Buffer.from(syncKeys(key).publicKey, "base64"), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const check = (words: string) => webcrypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publicKey, Buffer.from(headers["x-hostfix-signature"]!, "base64url"), new TextEncoder().encode(words));
    expect(await check(`${SYNC_PURPOSE}:${headers["x-hostfix-time"]}`)).toBe(true);
    expect(await check(`${SYNC_PURPOSE}:${Number(headers["x-hostfix-time"]) + 1}`)).toBe(false);
  });

  it("comes back as words for the screen when it is not set up, refused or unreachable", async () => {
    expect(await fetchWebsiteSignups(undefined)).toMatchObject({ ok: false });
    expect(await fetchWebsiteSignups(key, async () => new Response("no", { status: 401 }))).toMatchObject({ ok: false });
    expect(await fetchWebsiteSignups(key, async () => { throw new Error("offline"); })).toMatchObject({ ok: false });
    const seen: Record<string, string>[] = [];
    const list = await fetchWebsiteSignups(key, async (_url, init) => { seen.push(init?.headers ?? {}); return Response.json({ signups: [row()] }); });
    expect(list).toMatchObject({ ok: true, signups: [{ fullName: "Sam Sparks" }] });
    expect(Object.keys(seen[0]!).sort()).toEqual(["x-hostfix-signature", "x-hostfix-time"]);
  });
});

describe("bringing a signed tradie into the app", () => {
  it("makes them waiting for approval with everything they typed, their licence, certificate and agreement", async () => {
    const markets = await listMarkets(t.db);
    const files = memoryFiles();
    const result = await importSignup(t.db, files, one(), markets, "staff:joe", pdfFetcher);
    expect(result).toMatchObject({ ok: true, already: false, notes: [] });
    if (!result.ok) return;
    const tradie = (await getTradie(t.db, result.tradieId))!;
    expect(tradie).toMatchObject({
      name: "Sam Sparks", businessName: "Sparks Electrical Limited", phone: "+64215550142", email: "sam@example.com", market: "queenstown",
      status: "applied", trades: ["electrician"], daysAvailable: ["mon", "tue", "wed", "thu", "fri"], hoursFrom: 7, hoursTo: 19,
      gstRegistered: true, gstNumber: "123456789", insurer: "DUAL", insurancePolicyNumber: "PB/08314", insuranceExpiresOn: "2027-11-25",
      alsoMarkets: ["wanaka"], areas: ["queenstown-central", "frankton", "lake-hayes", "wanaka-town", "hawea"], agreementVersion: TRADIE_AGREEMENT_VERSION,
    });
    // Not approved by this: a person still does that.
    expect(tradie.approvedAt).toBeNull();
    expect(tradie.recordCheckSeenAt).toBeNull();
    // The agreement is dated when they signed it on the website, not when it was brought in.
    expect(tradie.agreedAt?.toISOString()).toBe("2026-11-30T04:04:06.607Z");
    expect(tradie.notes).toContain("They ticked areas in 2 towns, so they take jobs in each (home town: queenstown; also: wanaka)");
    expect(tradie.notes).toContain("they will send it before their first job");
    expect(await listLicences(t.db, tradie.id)).toMatchObject([{ trade: "electrician", licenceNumber: "EW142692", expiresOn: "2028-10-30", verifiedAt: null }]);
    const certificates = await listInsuranceCertificates(t.db, tradie.id);
    expect(certificates).toHaveLength(1);
    expect(certificates[0]).toMatchObject({ contentType: "application/pdf", bytes: PDF.byteLength });
    expect(files.kept.size).toBe(1);
    const audits = await t.db.query<{ action: string; detail: { agreementSha256: string } }>("select action, detail from public.audit_log where entity_id = $1 and action = 'tradie.brought_in_from_website'", [tradie.id]);
    expect(audits).toHaveLength(1);
    expect(audits[0]!.detail.agreementSha256).toBe(row().agreement_sha256);
  });

  it("pressed twice makes one tradie", async () => {
    const markets = await listMarkets(t.db);
    const first = await importSignup(t.db, memoryFiles(), one(), markets, "staff:joe", pdfFetcher);
    const second = await importSignup(t.db, memoryFiles(), one(), markets, "staff:joe", pdfFetcher);
    expect(first.ok && second.ok && second.already && second.tradieId === first.tradieId).toBe(true);
    expect((await importedSignups(t.db)).size).toBe(1);
    expect(await t.db.query("select id from public.tradies")).toHaveLength(1);
  });

  it("still brings them in when the certificate or an older agreement does not come across, and says so", async () => {
    const markets = await listMarkets(t.db);
    const noFile: Fetcher = async () => new Response("gone", { status: 404 });
    const result = await importSignup(t.db, memoryFiles(), one({ agreement_version: "21 November 2026" }), markets, "staff:joe", noFile);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.notes.join(" ")).toMatch(/agree again/);
    expect(result.notes.join(" ")).toMatch(/certificate did not come across/);
    const tradie = (await getTradie(t.db, result.tradieId))!;
    expect(tradie.agreementVersion).toBeNull();
    expect(tradie.insuranceCertificateId).toBeNull();
    // A file that is not a PDF or picture is not kept, whatever it is called.
    const html: Fetcher = async () => new Response("<html>sign in</html>", { status: 200, headers: { "content-type": "application/pdf" } });
    const other = await importSignup(t.db, memoryFiles(), one({ id: "0b5d6719-5c5b-424b-824b-79c9c2f677cc", phone: "021 555 0143", email: "other@example.com" }), markets, "staff:joe", html);
    expect(other.ok && other.notes.join(" ")).toMatch(/certificate did not come across/);
  });

  it("refuses, in words, a mobile it cannot read, no known trade, and someone already in the app", async () => {
    const markets = await listMarkets(t.db);
    expect(await importSignup(t.db, memoryFiles(), one({ phone: "ring the office" }), markets, "staff:joe", pdfFetcher)).toMatchObject({ ok: false, reason: expect.stringContaining("mobile number") });
    expect(await importSignup(t.db, memoryFiles(), one({ trades: ["tiler"] }), markets, "staff:joe", pdfFetcher)).toMatchObject({ ok: false, reason: expect.stringContaining("no trade the app knows") });
    expect(await importSignup(t.db, memoryFiles(), one({ areas: [], towns: "Christchurch" }), markets, "staff:joe", pdfFetcher)).toMatchObject({ ok: false, reason: expect.stringContaining("outside the towns open in the app") });
    expect(await t.db.query("select id from public.tradies")).toHaveLength(0);
    await importSignup(t.db, memoryFiles(), one(), markets, "staff:joe", pdfFetcher);
    const twin = await importSignup(t.db, memoryFiles(), one({ id: "540b7e2c-6944-4776-b0a7-cfa94ef58ec2" }), markets, "staff:joe", pdfFetcher);
    expect(twin).toMatchObject({ ok: false, reason: expect.stringContaining("already has an account") });
    expect(await t.db.query("select id from public.tradies")).toHaveLength(1);
  });
});
