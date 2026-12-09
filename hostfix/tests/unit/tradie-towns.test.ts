import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { markets as configMarkets } from "@config/markets";
import { setTestNow } from "@/lib/clock";
import { areaCoverage, canStillTake, coverage, eligibleTradies, getTradie, listSlots, listTradies, setSlot, setTradieAreas, setTradieMarkets, TradieError, tradieMarkets } from "@/lib/tradies/service";
import { scorecards } from "@/lib/tradies/scorecard";
import { testDb } from "./db";
import { liveMarket, makeTradie, MONDAY_10AM } from "./factory";

/**
 * A TRADIE CAN WORK IN MORE THAN ONE TOWN (DECISIONS.md, 2026-12-06). Queenstown and Wānaka are an hour apart and
 * share tradies. Each tradie has one home town and can be switched on for others in the same country: they are then
 * offered jobs there, in the areas ticked, and can hold a first-choice or backup slot there.
 */

const t = testDb();

beforeEach(() => setTestNow(MONDAY_10AM));
afterEach(() => setTestNow(null));

const WANAKA_AREAS = ["wanaka-town", "albert-town", "hawea", "luggate", "cardrona"];
const inWanaka = { market: "wanaka", trade: "plumber", licenceRequired: true, today: "2026-11-16", weekday: "mon", hour: null };
const inQueenstown = { ...inWanaka, market: "queenstown" };
const ids = (rows: { tradieId: string }[]) => rows.map((row) => row.tradieId);

describe("a tradie who works in two towns", () => {
  it("is only offered home-town jobs until the other town is switched on, then both", async () => {
    await liveMarket(t.db);
    const sean = await makeTradie(t.db);
    expect(ids(await eligibleTradies(t.db, inQueenstown))).toEqual([sean.tradieId]);
    expect(await eligibleTradies(t.db, inWanaka)).toEqual([]);
    expect(await canStillTake(t.db, sean.tradieId, { ...inWanaka, area: "albert-town" })).toBe(false);

    const saved = (await setTradieMarkets(t.db, sean.tradieId, ["wanaka"], "staff:joe"))!;
    expect(saved.market).toBe("queenstown");
    expect(saved.alsoMarkets).toEqual(["wanaka"]);
    expect(tradieMarkets(saved)).toEqual(["queenstown", "wanaka"]);
    // Switching a town on brings every one of its areas, and keeps the home town's.
    expect(saved.areas).toEqual(expect.arrayContaining([...WANAKA_AREAS, "frankton", "arrowtown"]));

    expect(ids(await eligibleTradies(t.db, inQueenstown))).toEqual([sean.tradieId]);
    expect(ids(await eligibleTradies(t.db, { ...inWanaka, area: "albert-town" }))).toEqual([sean.tradieId]);
    expect(await canStillTake(t.db, sean.tradieId, { ...inWanaka, area: "albert-town" })).toBe(true);
    expect(await canStillTake(t.db, sean.tradieId, { ...inQueenstown, area: "frankton" })).toBe(true);
  });

  it("covers only the areas ticked in each town", async () => {
    await liveMarket(t.db);
    const mark = await makeTradie(t.db);
    await setTradieMarkets(t.db, mark.tradieId, ["wanaka"], "staff:joe");
    const narrowed = (await setTradieAreas(t.db, mark.tradieId, ["frankton", "cardrona", "not-an-area"], "staff:joe"))!;
    expect(narrowed.areas).toEqual(["frankton", "cardrona"]);
    expect(ids(await eligibleTradies(t.db, { ...inWanaka, area: "cardrona" }))).toEqual([mark.tradieId]);
    expect(await eligibleTradies(t.db, { ...inWanaka, area: "wanaka-town" })).toEqual([]);
    expect(await eligibleTradies(t.db, { ...inQueenstown, area: "arrowtown" })).toEqual([]);
    expect(await canStillTake(t.db, mark.tradieId, { ...inWanaka, area: "wanaka-town" })).toBe(false);
  });

  it("shows in both towns' lists, counts and scorecards, and can be first choice in the other town", async () => {
    await liveMarket(t.db);
    const both = await makeTradie(t.db, { slot: 1 });
    const homeOnly = await makeTradie(t.db);
    await setTradieMarkets(t.db, both.tradieId, ["wanaka"], "staff:joe");

    expect((await listTradies(t.db, { market: "wanaka" })).map((tradie) => tradie.id)).toEqual([both.tradieId]);
    expect((await listTradies(t.db, { market: "queenstown" })).map((tradie) => tradie.id).sort()).toEqual([both.tradieId, homeOnly.tradieId].sort());
    expect((await coverage(t.db, "wanaka", "2026-11-16")).find((row) => row.trade === "plumber")?.ready).toBe(1);
    expect((await coverage(t.db, "queenstown", "2026-11-16")).find((row) => row.trade === "plumber")?.ready).toBe(2);
    expect((await areaCoverage(t.db, "wanaka")).filter((row) => row.trade === "plumber" && row.area === "hawea")).toEqual([{ area: "hawea", trade: "plumber", tradies: 1 }]);
    expect((await scorecards(t.db, "wanaka")).map((card) => card.tradieId)).toEqual([both.tradieId]);

    // A slot is per town: first choice in Queenstown says nothing about Wānaka until it is set there.
    expect((await eligibleTradies(t.db, inWanaka))[0]).toMatchObject({ tradieId: both.tradieId, slotRank: null });
    await setSlot(t.db, { market: "wanaka", trade: "plumber", rank: 2, tradieId: both.tradieId }, "staff:joe");
    expect((await eligibleTradies(t.db, inWanaka))[0]).toMatchObject({ tradieId: both.tradieId, slotRank: 2 });
    expect((await eligibleTradies(t.db, inQueenstown))[0]).toMatchObject({ tradieId: both.tradieId, slotRank: 1 });
    // Someone who does not work in Wānaka cannot hold a slot there.
    await expect(setSlot(t.db, { market: "wanaka", trade: "plumber", rank: 1, tradieId: homeOnly.tradieId }, "staff:joe")).rejects.toThrow(TradieError);
  });

  it("loses the other town's areas and slots, and nothing else, when the town is switched off", async () => {
    await liveMarket(t.db);
    const sam = await makeTradie(t.db, { slot: 1 });
    await setTradieMarkets(t.db, sam.tradieId, ["wanaka"], "staff:joe");
    await setSlot(t.db, { market: "wanaka", trade: "plumber", rank: 1, tradieId: sam.tradieId }, "staff:joe");
    await setTradieAreas(t.db, sam.tradieId, ["frankton", "hawea"], "staff:joe");

    const back = (await setTradieMarkets(t.db, sam.tradieId, [], "staff:joe"))!;
    expect(back.alsoMarkets).toEqual([]);
    expect(back.areas).toEqual(["frankton"]);
    expect(await listSlots(t.db, "wanaka")).toEqual([]);
    expect((await listSlots(t.db, "queenstown")).map((slot) => slot.tradieId)).toEqual([sam.tradieId]);
    expect(await eligibleTradies(t.db, inWanaka)).toEqual([]);
    // Saved twice, or with the home town ticked by mistake: the same answer.
    expect((await setTradieMarkets(t.db, sam.tradieId, ["queenstown", "wanaka", "wanaka"], "staff:joe"))!.alsoMarkets).toEqual(["wanaka"]);
    const actions = await t.db.query<{ action: string }>("select action from public.audit_log where entity_id = $1 and action = 'tradie.towns_saved'", [sam.tradieId]);
    expect(actions).toHaveLength(3);
  });

  it("refuses a town that is not in the app, or one in another country", async () => {
    await liveMarket(t.db);
    const tradie = await makeTradie(t.db);
    await expect(setTradieMarkets(t.db, tradie.tradieId, ["christchurch"], "staff:joe")).rejects.toThrow("not in the app");
    // Their payout account belongs to one country: a tradie cannot be paid Australian jobs through a NZ one.
    await t.db.query("update public.markets set country = 'AU', currency = 'AUD' where slug = 'wanaka'");
    await expect(setTradieMarkets(t.db, tradie.tradieId, ["wanaka"], "staff:joe")).rejects.toThrow("different country");
    expect((await getTradie(t.db, tradie.tradieId))!.alsoMarkets).toEqual([]);
    expect(await setTradieMarkets(t.db, "00000000-0000-4000-8000-000000000000", ["wanaka"], "staff:joe")).toBeNull();
  });
});

describe("what makes two towns safe to share", () => {
  it("no two towns use the same area key, because a tradie's areas are one list across their towns", () => {
    const keys = configMarkets.flatMap((market) => market.areas.map((area) => area.key));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("the migration gives the tradies who ticked both towns on the website their Wānaka areas, once", async () => {
    await liveMarket(t.db);
    const sean = await makeTradie(t.db);
    const other = await makeTradie(t.db);
    await t.db.query("update public.tradies set website_signup_id = 'ecdcee0c-7311-4755-a2cc-49986f5418e3', areas = '{frankton,arrowtown}' where id = $1::uuid", [sean.tradieId]);
    const sql = readFileSync(path.join(__dirname, "../../supabase/migrations/20261216000000_tradie_also_markets.sql"), "utf8");
    await t.db.exec(sql);
    await t.db.exec(sql);
    const after = (await getTradie(t.db, sean.tradieId))!;
    expect(after.alsoMarkets).toEqual(["wanaka"]);
    expect([...after.areas].sort()).toEqual(["albert-town", "arrowtown", "cardrona", "frankton", "hawea", "luggate", "wanaka-town"]);
    expect((await getTradie(t.db, other.tradieId))!.alsoMarkets).toEqual([]);
  });

  it("sets every website tradie's towns and areas from their sign-up, adding and never taking away", async () => {
    await liveMarket(t.db);
    const patrick = await makeTradie(t.db); // typed both towns before the tick boxes existed: Queenstown only until now
    const chris = await makeTradie(t.db); // ticked Arrowtown only
    const luke = await makeTradie(t.db); // a Wānaka tradie
    const byHand = await makeTradie(t.db); // added by hand: no sign-up, never touched
    await t.db.query("update public.tradies set website_signup_id = 'b0cb436d-1528-4fba-944f-69f7da71466e' where id = $1::uuid", [patrick.tradieId]);
    // Chris has since added Gibbston himself: it stays.
    await t.db.query("update public.tradies set website_signup_id = 'd22e4830-14bc-4f44-818f-b918601a0bee', areas = '{arrowtown,gibbston}' where id = $1::uuid", [chris.tradieId]);
    await t.db.query("update public.tradies set website_signup_id = '661b491e-9e91-4533-8daa-49862e14d3a7', market = 'wanaka', areas = '{hawea}' where id = $1::uuid", [luke.tradieId]);
    const before = (await getTradie(t.db, byHand.tradieId))!;
    const sql = readFileSync(path.join(__dirname, "../../supabase/migrations/20261217000000_towns_from_signups.sql"), "utf8");
    await t.db.exec(sql);
    await t.db.exec(sql);

    const p = (await getTradie(t.db, patrick.tradieId))!;
    expect(p).toMatchObject({ market: "queenstown", alsoMarkets: ["wanaka"] });
    expect([...p.areas].sort()).toEqual([...configMarkets.find((m) => m.slug === "queenstown")!.areas, ...configMarkets.find((m) => m.slug === "wanaka")!.areas].map((area) => area.key).sort());
    const c = (await getTradie(t.db, chris.tradieId))!;
    expect(c.alsoMarkets).toEqual([]);
    expect([...c.areas].sort()).toEqual(["arrowtown", "gibbston"]);
    const l = (await getTradie(t.db, luke.tradieId))!;
    expect(l).toMatchObject({ market: "wanaka", alsoMarkets: [] });
    expect([...l.areas].sort()).toEqual([...WANAKA_AREAS].sort());
    expect(await getTradie(t.db, byHand.tradieId)).toEqual(before);
    // Patrick is now offered Wānaka jobs.
    expect(ids(await eligibleTradies(t.db, { ...inWanaka, area: "luggate" })).sort()).toEqual([patrick.tradieId, luke.tradieId].sort());
  });
});
