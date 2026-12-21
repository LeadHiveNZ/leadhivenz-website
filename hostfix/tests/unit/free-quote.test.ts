import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isFreeQuoteTrade } from "@config/trades";
import { setTestNow } from "@/lib/clock";
import { acceptOffer } from "@/lib/dispatch/cascade";
import { previewPrice } from "@/lib/jobs/create";
import { initialLines } from "@/lib/jobs/pricing";
import { goAheadPrices } from "@/lib/jobs/report-data";
import { getJobForStaff, listLines } from "@/lib/jobs/store";
import { markEnRoute, submitQuote } from "@/lib/jobs/work";
import { testDb } from "./db";
import { arrive, HOUSE, liveMarket, logJob, makeOwner, makeProperty, makeTradie, MONDAY_10AM, offersFor } from "./factory";

/**
 * PAINTING IS PRICED BY A FREE QUOTE (DECISIONS.md, 2026-12-07).
 *
 * Worked by hand: an off-menu painter job starts with one line, "Free quote visit", NZ$0 to the owner and NZ$0 to the
 * painter. There is no call-out credit (NZ$0 to credit). A NZ$300 (30000) quote is owner 30000, painter 30000 less
 * 15% (4500) = 25500, and it waits for the owner even though it is under the NZ$600 no-ask limit. Any other trade off
 * the menu still starts with the NZ$225 call-out, NZ$190 to the tradie.
 * MONDAY_10AM is Monday 16 November 2026, 10:00am in Queenstown.
 */

const t = testDb();
beforeEach(() => setTestNow(MONDAY_10AM));
afterEach(() => setTestNow(null));

async function setup() {
  await liveMarket(t.db, { min_minutes_on_site: 0 });
  const owner = await makeOwner(t.db);
  const property = await makeProperty(t.db, owner.ownerId, { name: "Lakeview" });
  const painter = await makeTradie(t.db, { trades: ["painter"], licence: "none", slot: 1, name: "Alex Painter" });
  return { owner, property, painter };
}

const active = async (jobId: string) => (await listLines(t.db, jobId)).filter((line) => line.status === "active").map((line) => [line.kind, line.label, line.ownerCents, line.tradieCents]);

describe("free quote trades", () => {
  it("painters quote for free; other trades do not", () => {
    expect(isFreeQuoteTrade("painter")).toBe(true);
    expect(isFreeQuoteTrade("plumber")).toBe(false);
    expect(isFreeQuoteTrade("other")).toBe(false);
    expect(isFreeQuoteTrade(null)).toBe(false);
  });

  it("starts a free quote job with a NZ$0 line instead of the call-out", () => {
    const market = { diagnosisFeeCents: 22500, diagnosisPayoutCents: 19000, urgentSurchargeCents: 5000, emergencySurchargeCents: 15000, afterHoursSurchargeCents: 14000, platformFeeBps: 1500 };
    const base = { item: null, urgent: false, afterHours: false, urgentIncluded: false };
    expect(initialLines(market as never, { ...base, freeQuote: true })).toEqual([{ kind: "diagnosis", label: "Free quote visit", ownerCents: 0, tradieCents: 0 }]);
    expect(initialLines(market as never, base)).toEqual([{ kind: "diagnosis", label: "Call-out and diagnosis", ownerCents: 22500, tradieCents: 19000 }]);
  });
});

describe("a painting job", () => {
  it("costs the owner nothing to book, is never urgent, and goes to the painter", async () => {
    const s = await setup();
    const job = await logJob(t.db, s.property, { menuItemId: null, offMenuTrade: "painter", offMenuTitle: "Repaint the lounge", urgent: true, emergency: true });
    expect(job).toMatchObject({ trade: "painter", urgency: "standard", ownerTotalCents: 0, tradieTotalCents: 0 });
    expect(await active(job.id)).toEqual([["diagnosis", "Free quote visit", 0, 0]]);
    expect((await offersFor(t.db, job.id)).map((offer) => offer.tradie_id)).toEqual([s.painter.tradieId]);

    const preview = await previewPrice(t.db, s.property, { menuItemId: null, trade: "painter", urgent: true });
    expect(preview).toMatchObject({ ownerCents: 0, tradieCents: 0 });
    const other = await previewPrice(t.db, s.property, { menuItemId: null, trade: "plumber", urgent: false });
    expect(other).toMatchObject({ ownerCents: 22500, tradieCents: 19000 });
  });

  it("the owner's go-ahead buttons offer standard only, at NZ$0", async () => {
    const s = await setup();
    const prices = await goAheadPrices(t.db, s.property, { menuItemId: null, trade: "painter", licenceRequired: false });
    expect(prices).toMatchObject({ urgent: null, emergency: null, noCover: null, freeQuote: true, standard: { ownerCents: 0 } });
  });

  it("the painter's quote always waits for the owner's yes, with no call-out credit", async () => {
    const s = await setup();
    const job = await logJob(t.db, s.property, { menuItemId: null, offMenuTrade: "painter", offMenuTitle: "Repaint the lounge" });
    const [offer] = await offersFor(t.db, job.id);
    await t.db.tx((tx) => acceptOffer(tx, offer!.id, "link"));
    await markEnRoute(t.db, job.id, s.painter.tradieId);
    const arrived = await arrive(t.db, job.id, s.painter.tradieId, HOUSE);
    if (!arrived.ok) throw new Error(arrived.message);

    const small = await submitQuote(t.db, job.id, s.painter.tradieId, { description: "Touch up the hallway", labourCents: 30000, uploadIds: [] });
    if (!small.ok) throw new Error(small.message);
    expect(small.quote).toMatchObject({ status: "pending", needsApproval: true, ownerTotalCents: 30000, tradieTotalCents: 25500, creditCents: 0 });
    expect((await getJobForStaff(t.db, job.id))!.status).toBe("awaiting_approval");
  });
});
