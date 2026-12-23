import { audit } from "@/lib/audit";
import { now } from "@/lib/clock";
import type { Db } from "@/lib/db/types";
import { raiseException } from "@/lib/ops/exceptions";

/**
 * A tradie marked as ready to be paid turns out not to be. They are marked not ready, so they are not offered jobs we
 * could not pay them for, and see "Add bank details" again. The team is told once.
 *
 *  - "missing": the payment company does not know the account (one made in its test area, before the live key).
 *  - "stopped": it knows the account but has stopped paying it, for example because it wants more details.
 *
 * The account number is kept: were the wrong key ever put in for a while, the timer's next check with the right one
 * marks everybody ready again. "Add bank details" replaces an account that is really gone.
 */
export async function payoutAccountStopped(db: Db, tradieId: string, why: "missing" | "stopped"): Promise<boolean> {
  return db.tx(async (tx) => {
    const rows = await tx.query<{ business_name: string; market: string }>(
      `update public.tradies set payouts_enabled = false, payout_checked_at = $2::timestamptz
        where id = $1::uuid and payouts_enabled returning business_name, market`,
      [tradieId, now().toISOString()],
    );
    const tradie = rows[0];
    if (!tradie) return false;
    await audit(tx, { actor: "system", action: "tradie.payouts_stopped", entity: "tradie", entityId: tradieId, detail: { why } });
    await raiseException(tx, {
      kind: "needs_review", market: tradie.market, tradieId, dedupeKey: `payouts_stopped:${tradieId}`,
      summary: why === "missing"
        ? `${tradie.business_name} was marked as ready to be paid, but the payment company does not know their account (most likely one from when payments were in test mode). They get no job offers until they add their bank details again.`
        : `The payment company has stopped paying out to ${tradie.business_name}, most likely because it needs more details from them. They get no job offers until they finish their bank details on their profile.`,
    });
    return true;
  });
}
