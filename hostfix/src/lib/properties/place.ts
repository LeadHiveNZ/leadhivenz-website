import type { Market } from "@config/markets";
import type { Db } from "@/lib/db/types";
import { foldPlace, marketForSuburb } from "@/lib/markets/areas";
import { getTier, listTiers } from "@/lib/markets/store";
import type { PaymentsGateway } from "@/lib/payments/gateway";
import { openPortfolio } from "./portfolio";
import { addAccessNotesForStaff, createProperties, listProperties, PropertyError, type Property, type PropertyRowInput } from "./service";

/**
 * WHICH TOWN A PROPERTY IS SAVED IN (30 Nov 2026).
 *
 * The add-a-property screens start on one town (Queenstown) with the others a
 * tap away. An owner in Wānaka who never tapped saw only Queenstown's areas
 * and thought Wānaka was missing. So the suburb decides: a suburb that belongs
 * to another town we are taking properties in is saved in that town, whichever
 * town the screen was showing. A manager can paste Queenstown and Wānaka
 * addresses in one list and each lands in the right place.
 *
 * Only a clear answer moves a property: the suburb is in none of the chosen
 * town's areas and in exactly one other town's. Anything else stays where the
 * owner put it. The rule itself is `marketForSuburb` in src/lib/markets/areas.ts
 * (no database, so the screens can use it as the owner types).
 */

/**
 * The membership a property joins in a town: the one asked for if it is that
 * town's, otherwise the owner's Portfolio there, otherwise the town's first
 * per-property membership. Null when the town offers none.
 */
export async function tierForMarket(db: Db, ownerId: string, marketSlug: string, wantedTierId: string): Promise<string | null> {
  const wanted = await getTier(db, wantedTierId);
  if (wanted && wanted.market === marketSlug && wanted.active) return wanted.id;
  const portfolio = await openPortfolio(db, ownerId, marketSlug);
  if (portfolio?.tierId) return portfolio.tierId;
  const tiers = (await listTiers(db, marketSlug)).filter((tier) => tier.active && tier.billingBasis === "per_property");
  // The same kind of membership as the one asked for, where the town has it (Essential in one town, Essential in the other).
  return (tiers.find((tier) => wanted && tier.key === wanted.key) ?? tiers[0])?.id ?? null;
}

export type PlacedRows = {
  saved: number;
  /** Lines left out because the owner already has that address (only when `skipExisting` is on). */
  skipped: number;
  /** Of those left out, how many had new access details added to the one already there (only with `notesActor`). */
  notesAdded: number;
  /** Of those left out, how many had new details that did not fit under the notes already there (over the limit). */
  notesTooLong: number;
  byTown: { slug: string; name: string; count: number }[];
};

const sameAddress = (row: { addressLine1: string; suburb: string }) => `${foldPlace(row.addressLine1)}|${foldPlace(row.suburb)}`;

/**
 * Saves a pasted list, each line in the town its suburb belongs to, with that
 * town's membership. Used by the owner's own "Add many at once" and by staff
 * loading a list a manager sent in (the admin owner page).
 *
 * `skipExisting` (staff loads) leaves out a line whose street address and
 * suburb the owner already has, and repeats inside the list, so pasting the
 * same list twice adds nothing the second time.
 *
 * With `notesActor` (staff loads, 4 Dec 2026), a line for an address the owner already has still brings its access
 * details: they are added under the property's notes (`addAccessNotesForStaff`), written to the audit log under that
 * actor. A manager who sends back the details sheet for places already on their account gets them in the app.
 *
 * Each town is saved in one step. If a later town fails the earlier ones stay
 * saved, and the error says how many.
 */
export async function saveRowsByTown(
  db: Db, ownerId: string,
  input: { chosen: Market; wantedTierId: string; rows: PropertyRowInput[]; joinable: readonly Market[]; skipExisting?: boolean; notesActor?: string },
  gatewayFor: (inner: Db, market: Market) => PaymentsGateway | null,
): Promise<PlacedRows> {
  let rows = input.rows;
  let skipped = 0;
  let notesAdded = 0;
  let notesTooLong = 0;
  if (input.skipExisting) {
    const existing = new Map<string, Property>();
    for (const property of await listProperties(db, ownerId)) if (property.status !== "cancelled") existing.set(sameAddress(property), property);
    const have = new Set(existing.keys());
    const fresh: PropertyRowInput[] = [];
    for (const row of rows) {
      const key = sameAddress(row);
      if (have.has(key)) {
        skipped += 1;
        const property = existing.get(key);
        if (input.notesActor && property && row.accessNotes?.trim()) {
          const outcome = await addAccessNotesForStaff(db, property, row.accessNotes, input.notesActor);
          if (outcome === "added") {
            notesAdded += 1;
            // A later line for the same address sees what this one added.
            const updated = (await listProperties(db, ownerId)).find((candidate) => candidate.id === property.id);
            if (updated) existing.set(key, updated);
          } else if (outcome === "too_long") notesTooLong += 1;
        }
      } else {
        have.add(key);
        fresh.push(row);
      }
    }
    rows = fresh;
  }

  const byTown = new Map<string, PropertyRowInput[]>();
  for (const row of rows) {
    const town = marketForSuburb(input.joinable, input.chosen.slug, row.suburb);
    byTown.set(town, [...(byTown.get(town) ?? []), row]);
  }
  const groups: { town: Market; tier: string; rows: PropertyRowInput[] }[] = [];
  const keep = (extra: PropertyRowInput[]) => {
    const home = groups.find((group) => group.town.slug === input.chosen.slug);
    if (home) home.rows.push(...extra);
    else groups.push({ town: input.chosen, tier: input.wantedTierId, rows: [...extra] });
  };
  for (const [slug, list] of byTown) {
    if (slug === input.chosen.slug) {
      keep(list);
      continue;
    }
    const town = input.joinable.find((candidate) => candidate.slug === slug);
    const tier = town ? await tierForMarket(db, ownerId, slug, input.wantedTierId) : null;
    // A town with no membership to join: those lines stay in the town chosen.
    if (town && tier) groups.push({ town, tier, rows: list });
    else keep(list);
  }

  let saved = 0;
  const placed: PlacedRows["byTown"] = [];
  for (const group of groups) {
    try {
      // With a card already on file each one is covered straight away. In pre-launch they are only saved (createProperties).
      await createProperties(db, ownerId, { market: group.town.slug, tierId: group.tier, rows: group.rows }, (inner) => gatewayFor(inner, group.town));
    } catch (error) {
      if (!(error instanceof PropertyError)) throw error;
      throw new PropertyError(saved > 0 ? `${saved} were saved, the rest were not. ${error.message} Check the Properties list before pasting again.` : `Nothing was saved. ${error.message}`);
    }
    saved += group.rows.length;
    placed.push({ slug: group.town.slug, name: group.town.name, count: group.rows.length });
  }
  return { saved, skipped, notesAdded, notesTooLong, byTown: placed };
}
