import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findMarket } from "@config/markets";
import { setTestNow } from "@/lib/clock";
import { marketForSuburb } from "@/lib/markets/areas";
import { listTiers } from "@/lib/markets/store";
import { saveRowsByTown, tierForMarket } from "@/lib/properties/place";
import { createProperties, listProperties } from "@/lib/properties/service";
import { testDb } from "./db";
import { makeOwner, MONDAY_10AM } from "./factory";

/**
 * Which town a property is saved in (src/lib/properties/place.ts, 30 Nov 2026). The screens start on Queenstown;
 * an owner in Wānaka who never tapped the other town saw only Queenstown's areas. The suburb decides.
 */

const t = testDb();
beforeEach(() => setTestNow(MONDAY_10AM));
afterEach(() => setTestNow(null));

const towns = [findMarket("queenstown")!, findMarket("wanaka")!];

describe("the town from the suburb", () => {
  it("moves a Wānaka suburb typed on the Queenstown screen to Wānaka, and the other way round", () => {
    for (const suburb of ["Wanaka", "Wānaka", "Albert Town", "Lake Hawea", "Luggate", "Cardrona"]) expect(marketForSuburb(towns, "queenstown", suburb), suburb).toBe("wanaka");
    for (const suburb of ["Fernhill", "Frankton", "Arrowtown", "Jacks Point", "Glenorchy"]) expect(marketForSuburb(towns, "wanaka", suburb), suburb).toBe("queenstown");
  });

  it("leaves a property where the owner put it when the suburb is in that town, or in neither", () => {
    expect(marketForSuburb(towns, "queenstown", "Frankton")).toBe("queenstown");
    expect(marketForSuburb(towns, "wanaka", "Albert Town")).toBe("wanaka");
    for (const suburb of ["Cromwell", "Kingston", "", "Somewhere Else"]) {
      expect(marketForSuburb(towns, "queenstown", suburb), suburb).toBe("queenstown");
      expect(marketForSuburb(towns, "wanaka", suburb), suburb).toBe("wanaka");
    }
  });

  it("does nothing when only one town is taking properties", () => {
    expect(marketForSuburb([towns[0]!], "queenstown", "Wanaka")).toBe("queenstown");
  });
});

describe("the membership a property joins in the other town", () => {
  it("keeps the membership asked for when it is that town's, and finds the same kind in the other town when it is not", async () => {
    const owner = await makeOwner(t.db);
    const queenstown = (await listTiers(t.db, "queenstown")).filter((tier) => tier.active && tier.billingBasis === "per_property");
    const wanaka = (await listTiers(t.db, "wanaka")).filter((tier) => tier.active && tier.billingBasis === "per_property");
    expect(queenstown.length).toBeGreaterThan(0);
    expect(wanaka.length).toBeGreaterThan(0);
    expect(await tierForMarket(t.db, owner.ownerId, "queenstown", queenstown[0]!.id)).toBe(queenstown[0]!.id);
    const moved = await tierForMarket(t.db, owner.ownerId, "wanaka", queenstown[0]!.id);
    expect(wanaka.map((tier) => tier.id)).toContain(moved);
    expect(wanaka.find((tier) => tier.id === moved)?.key).toBe(queenstown[0]!.key);
    // Nonsense in the form still gets the town's own membership, never another town's.
    expect(wanaka.map((tier) => tier.id)).toContain(await tierForMarket(t.db, owner.ownerId, "wanaka", "not-a-tier"));
  });

  it("saves a pasted Wānaka address in Wānaka with a Wānaka area, beside Queenstown ones in Queenstown", async () => {
    const owner = await makeOwner(t.db);
    const queenstownTier = (await listTiers(t.db, "queenstown")).find((tier) => tier.active && tier.billingBasis === "per_property")!.id;
    const rows = [
      { name: "12 Fernhill Road", addressLine1: "12 Fernhill Road", suburb: "Fernhill", postcode: "9300", accessNotes: "" },
      { name: "5 Aubrey Road", addressLine1: "5 Aubrey Road", suburb: "Wanaka", postcode: "9305", accessNotes: "" },
      { name: "8 Capell Avenue", addressLine1: "8 Capell Avenue", suburb: "Lake Hawea", postcode: "9382", accessNotes: "" },
    ];
    // What the save step does: group by town, each group with that town's membership.
    for (const slug of ["queenstown", "wanaka"]) {
      const group = rows.filter((row) => marketForSuburb(towns, "queenstown", row.suburb) === slug);
      const tier = slug === "queenstown" ? queenstownTier : (await tierForMarket(t.db, owner.ownerId, slug, queenstownTier))!;
      await createProperties(t.db, owner.ownerId, { market: slug, tierId: tier, rows: group }, () => null);
    }
    const saved = (await listProperties(t.db, owner.ownerId)).map((property) => [property.name, property.market, property.area]).sort();
    expect(saved).toEqual([
      ["12 Fernhill Road", "queenstown", "queenstown-central"],
      ["5 Aubrey Road", "wanaka", "wanaka-town"],
      ["8 Capell Avenue", "wanaka", "hawea"],
    ]);
  });
});

describe("a list loaded in one go, by the owner or by staff for them", () => {
  const rowsFor = (lines: [string, string][]) => lines.map(([addressLine1, suburb]) => ({ name: addressLine1, addressLine1, suburb, postcode: "", accessNotes: "" }));

  it("puts each line in its own town and says how many went where", async () => {
    const owner = await makeOwner(t.db);
    const tier = (await listTiers(t.db, "queenstown")).find((candidate) => candidate.active && candidate.billingBasis === "per_property")!.id;
    const result = await saveRowsByTown(t.db, owner.ownerId, {
      chosen: towns[0]!, wantedTierId: tier, joinable: towns,
      rows: rowsFor([["12 Fernhill Road", "Fernhill"], ["5 Aubrey Road", "Wanaka"], ["3 Kawarau Road", "Frankton"], ["9 Mystery Lane", "Cromwell"]]),
    }, () => null);
    expect(result.saved).toBe(4);
    expect(result.skipped).toBe(0);
    // Cromwell is in neither town's areas: it stays in the town chosen, with no area.
    expect(Object.fromEntries(result.byTown.map((town) => [town.slug, town.count]))).toEqual({ queenstown: 3, wanaka: 1 });
    const saved = Object.fromEntries((await listProperties(t.db, owner.ownerId)).map((property) => [property.name, [property.market, property.area]]));
    expect(saved).toEqual({
      "12 Fernhill Road": ["queenstown", "queenstown-central"], "3 Kawarau Road": ["queenstown", "frankton"],
      "9 Mystery Lane": ["queenstown", null], "5 Aubrey Road": ["wanaka", "wanaka-town"],
    });
  });

  it("staff pasting the same list twice adds nothing the second time, and repeats inside a list are saved once", async () => {
    const owner = await makeOwner(t.db);
    const tier = (await listTiers(t.db, "queenstown")).find((candidate) => candidate.active && candidate.billingBasis === "per_property")!.id;
    const list = rowsFor([["12 Fernhill Road", "Fernhill"], ["5 Aubrey Road", "Wanaka"], ["12  fernhill road ", "FERNHILL"]]);
    const first = await saveRowsByTown(t.db, owner.ownerId, { chosen: towns[0]!, wantedTierId: tier, joinable: towns, rows: list, skipExisting: true }, () => null);
    expect([first.saved, first.skipped]).toEqual([2, 1]);
    const again = await saveRowsByTown(t.db, owner.ownerId, { chosen: towns[0]!, wantedTierId: tier, joinable: towns, rows: list, skipExisting: true }, () => null);
    expect([again.saved, again.skipped]).toEqual([0, 3]);
    expect(await listProperties(t.db, owner.ownerId)).toHaveLength(2);
    // One new address among old ones: only the new one is added.
    const more = await saveRowsByTown(t.db, owner.ownerId, { chosen: towns[0]!, wantedTierId: tier, joinable: towns, rows: [...list, ...rowsFor([["8 Capell Avenue", "Lake Hawea"]])], skipExisting: true }, () => null);
    expect([more.saved, more.skipped]).toEqual([1, 3]);
  });

  it("takes a manager's 63 addresses across both towns in one paste", async () => {
    const owner = await makeOwner(t.db);
    const tier = (await listTiers(t.db, "queenstown")).find((candidate) => candidate.active && candidate.billingBasis === "per_property")!.id;
    const list = rowsFor(Array.from({ length: 63 }, (_, index): [string, string] => [`${index + 1} Lake Road`, index % 3 === 0 ? "Albert Town" : "Frankton"]));
    const result = await saveRowsByTown(t.db, owner.ownerId, { chosen: towns[0]!, wantedTierId: tier, joinable: towns, rows: list, skipExisting: true }, () => null);
    expect(result.saved).toBe(63);
    expect(Object.fromEntries(result.byTown.map((town) => [town.slug, town.count]))).toEqual({ queenstown: 42, wanaka: 21 });
  });

  it("does not let an owner's own list touch anyone else's account", async () => {
    const mine = await makeOwner(t.db);
    const theirs = await makeOwner(t.db);
    const tier = (await listTiers(t.db, "queenstown")).find((candidate) => candidate.active && candidate.billingBasis === "per_property")!.id;
    await saveRowsByTown(t.db, mine.ownerId, { chosen: towns[0]!, wantedTierId: tier, joinable: towns, rows: rowsFor([["12 Fernhill Road", "Fernhill"]]), skipExisting: true }, () => null);
    expect(await listProperties(t.db, theirs.ownerId)).toHaveLength(0);
    // The same address on another account is not "already there" for this one.
    const other = await saveRowsByTown(t.db, theirs.ownerId, { chosen: towns[0]!, wantedTierId: tier, joinable: towns, rows: rowsFor([["12 Fernhill Road", "Fernhill"]]), skipExisting: true }, () => null);
    expect([other.saved, other.skipped]).toEqual([1, 0]);
  });
});
