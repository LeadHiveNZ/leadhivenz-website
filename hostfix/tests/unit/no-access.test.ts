import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addMinutes, setTestNow } from "@/lib/clock";
import { acceptOffer } from "@/lib/dispatch/cascade";
import { callsTried, noAccessBlock, recordCallTried, whoToCall } from "@/lib/jobs/no-access";
import { getJobForStaff } from "@/lib/jobs/store";
import type { Job } from "@/lib/jobs/types";
import { loadJobView } from "@/lib/jobs/view";
import { reportNoAccess } from "@/lib/jobs/work";
import { updateProperty } from "@/lib/properties/service";
import { testDb } from "./db";
import { arrive, HOUSE, liveMarket, logJob, makeOwner, makeProperty, makeTradie, MONDAY_10AM, offersFor, photo } from "./factory";

/**
 * "COULD NOT GET IN": CALL FIRST (DECISIONS.md, 2026-12-04).
 *
 *   The tradie must tap at least one call button and have been on site 10 minutes before "I could not get in" is
 *   taken. Times, Pacific/Auckland: Mon 16 Nov 10:00am = MONDAY_10AM. Arrived 10:00am, so the box opens at 10:10am.
 */

const t = testDb();
beforeEach(() => setTestNow(MONDAY_10AM));
afterEach(() => setTestNow(null));

async function setup(ownerPhone?: string | null) {
  await liveMarket(t.db);
  const owner = await makeOwner(t.db, ownerPhone === undefined ? {} : { phone: ownerPhone });
  const property = await makeProperty(t.db, owner.ownerId);
  const tradie = await makeTradie(t.db, { slot: 1, name: "Wakatipu Plumbing" });
  const other = await makeTradie(t.db, { slot: 2, name: "Remarkables Plumbing" });
  return { owner, property, tradie, other };
}
type Setup = Awaited<ReturnType<typeof setup>>;

async function onSite(s: Setup): Promise<Job> {
  const job = await logJob(t.db, s.property, { code: "PL-01" });
  const [offer] = await offersFor(t.db, job.id);
  await t.db.tx((tx) => acceptOffer(tx, offer!.id, "link"));
  setTestNow(MONDAY_10AM);
  const arrived = await arrive(t.db, job.id, s.tradie.tradieId, HOUSE);
  if (!arrived.ok) throw new Error(arrived.message);
  return arrived.job;
}

const couldNotGetIn = async (s: Setup, jobId: string) =>
  reportNoAccess(t.db, jobId, s.tradie.tradieId, { note: "Lockbox code did not work, nobody answering.", uploadIds: [await photo(t.db, `tradie:${s.tradie.tradieId}`)], ...HOUSE });

describe("could not get in: call first", () => {
  it("is refused before a call and before 10 minutes, and taken after both", async () => {
    const s = await setup();
    const job = await onSite(s);

    // 10:12, no call yet.
    setTestNow(addMinutes(MONDAY_10AM, 12));
    expect(await couldNotGetIn(s, job.id)).toMatchObject({ ok: false, message: expect.stringContaining("Call them") });

    // A call at 10:03, then 10:05: called, but not 10 minutes yet.
    setTestNow(addMinutes(MONDAY_10AM, 3));
    expect(await recordCallTried(t.db, job.id, s.tradie.tradieId, "owner")).toEqual({ ok: true });
    setTestNow(addMinutes(MONDAY_10AM, 5));
    expect(await couldNotGetIn(s, job.id)).toMatchObject({ ok: false, message: expect.stringContaining("10:10") });
    expect((await getJobForStaff(t.db, job.id))!.status).toBe("on_site");

    // 10:10: both done. The call-out is charged as before (PL-01 owner 22500, tradie 19000).
    setTestNow(addMinutes(MONDAY_10AM, 10));
    expect(await couldNotGetIn(s, job.id)).toMatchObject({ ok: true, job: { outcome: "no_access", ownerTotalCents: 22500, tradieTotalCents: 19000 } });
  });

  it("with nobody to call, it is the wait alone", async () => {
    const s = await setup(null);
    const job = await onSite(s);
    setTestNow(addMinutes(MONDAY_10AM, 9));
    expect(await couldNotGetIn(s, job.id)).toMatchObject({ ok: false });
    setTestNow(addMinutes(MONDAY_10AM, 10));
    expect(await couldNotGetIn(s, job.id)).toMatchObject({ ok: true });
  });

  it("calls the property's on-site contact first, then the owner, and shows the owner each call", async () => {
    const s = await setup();
    await updateProperty(t.db, s.owner.ownerId, s.property.id, { siteContactName: "Sarah, manager", siteContactPhone: "+64211234567" });
    const job = await onSite(s);
    const view = await loadJobView(t.db, job, "tradie");
    expect(whoToCall(view.property, view.owner, job).map((person) => [person.to, person.name])).toEqual([
      ["contact", "Sarah, manager"],
      ["owner", view.owner.name],
    ]);

    setTestNow(addMinutes(MONDAY_10AM, 2));
    expect(await recordCallTried(t.db, job.id, s.tradie.tradieId, "contact")).toEqual({ ok: true });
    // A double tap in the same minute is one record.
    expect(await recordCallTried(t.db, job.id, s.tradie.tradieId, "contact")).toEqual({ ok: true });
    expect((await callsTried(t.db, job.id)).map((call) => call.name)).toEqual(["Sarah, manager"]);

    const owner = await loadJobView(t.db, (await getJobForStaff(t.db, job.id))!, "owner");
    expect(owner.history.map((entry) => entry.title)).toContain("The tradie tried calling Sarah, manager");
  });

  it("only the tradie on the job can record a call, and only while it is under way", async () => {
    const s = await setup();
    const job = await onSite(s);
    expect(await recordCallTried(t.db, job.id, s.other.tradieId, "owner")).toMatchObject({ ok: false });
    // Nobody named on the property: there is no on-site contact to call.
    expect(await recordCallTried(t.db, job.id, s.tradie.tradieId, "contact")).toMatchObject({ ok: false });
    expect(await callsTried(t.db, job.id)).toEqual([]);
  });

  it("says what to do in plain words", () => {
    const arrivedAt = MONDAY_10AM;
    const zone = "Pacific/Auckland";
    expect(noAccessBlock({ arrivedAt, at: addMinutes(arrivedAt, 2), calls: 0, callable: 2, timeZone: zone })).toBe(
      "Call them with a button above, then wait until 10:10am. Codes are often fixed in a few minutes.",
    );
    expect(noAccessBlock({ arrivedAt, at: addMinutes(arrivedAt, 11), calls: 0, callable: 1, timeZone: zone })).toBe(
      "Call them with a button above first, so the owner can see you tried.",
    );
    expect(noAccessBlock({ arrivedAt, at: addMinutes(arrivedAt, 10), calls: 1, callable: 1, timeZone: zone })).toBeNull();
  });
});
