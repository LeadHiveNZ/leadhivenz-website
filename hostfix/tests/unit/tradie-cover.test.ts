import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setTestNow } from "@/lib/clock";
import { acceptOffer } from "@/lib/dispatch/cascade";
import { getJobForStaff } from "@/lib/jobs/store";
import { loadJobView } from "@/lib/jobs/view";
import { saveLicence, updateTradie } from "@/lib/tradies/service";
import { testDb } from "./db";
import { liveMarket, logJob, makeOwner, makeProperty, makeTradie, MONDAY_10AM, offersFor } from "./factory";

/**
 * THE OWNER HOLDS THE TRADIE'S INSURANCE AND LICENCE DETAILS (DECISIONS.md, 2026-12-03)
 *
 * The founder's position: HostFix is the middleman and pays up to NZ$1,000 on a job; anything above that is claimed
 * from the tradie's business and its public liability insurer directly. That only works if the owner has the
 * insurer, the policy number and the licence number from the moment the job is taken. The values below are typed
 * in by hand in the test, never read back from what the code stored.
 */
const t = testDb();
beforeEach(() => setTestNow(MONDAY_10AM));
afterEach(() => setTestNow(null));

async function takenJob() {
  await liveMarket(t.db);
  const owner = await makeOwner(t.db);
  const property = await makeProperty(t.db, owner.ownerId);
  const tradie = await makeTradie(t.db, { slot: 1, name: "Wakatipu Plumbing" });
  await updateTradie(t.db, tradie.tradieId, { insurer: "Vero Liability", insurancePolicyNumber: "HO-LIA-6001234", insuranceExpiresOn: "2027-06-30" }, "test");
  await saveLicence(t.db, tradie.tradieId, { trade: "plumber", licenceNumber: "PGDB 21456", expiresOn: "2027-03-31" }, "test");
  const job = await logJob(t.db, property, { code: "PL-01" });
  const [offer] = await offersFor(t.db, job.id);
  const result = await t.db.tx((tx) => acceptOffer(tx, offer!.id, "link"));
  if (result.result !== "accepted") throw new Error(result.result);
  return { job: (await getJobForStaff(t.db, job.id))!, tradie };
}

describe("what an owner is shown about the business that took their job", () => {
  it("shows the insurer, the policy number and the licence number as soon as the job is taken", async () => {
    const { job } = await takenJob();
    const view = await loadJobView(t.db, job, "owner");
    expect(view.tradie?.businessName).toBe("Wakatipu Plumbing");
    expect(view.tradie?.cover).toEqual({
      insurer: "Vero Liability",
      policyNumber: "HO-LIA-6001234",
      insuredTo: "2027-06-30",
      lbpNumber: null,
      licences: [{ trade: "plumber", number: "PGDB 21456" }],
    });
  });

  it("shows our team the same, and leaves it off the tradie's own job page", async () => {
    const { job } = await takenJob();
    expect((await loadJobView(t.db, job, "staff")).tradie?.cover?.policyNumber).toBe("HO-LIA-6001234");
    expect((await loadJobView(t.db, job, "tradie")).tradie?.cover).toBeNull();
  });

  it("never shows a licence that has run out", async () => {
    const { job, tradie } = await takenJob();
    // Monday 10am in the tests is in 2026: a licence that ran out in January 2020 is long gone.
    await saveLicence(t.db, tradie.tradieId, { trade: "plumber", licenceNumber: "PGDB 21456", expiresOn: "2020-01-31" }, "test");
    expect((await loadJobView(t.db, job, "owner")).tradie?.cover?.licences).toEqual([]);
  });
});
