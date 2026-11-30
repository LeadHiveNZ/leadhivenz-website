import type { Db } from "@/lib/db/types";
import { getTier, listTiers } from "@/lib/markets/store";
import { openPortfolio } from "./portfolio";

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
