import { audit } from "@/lib/audit";
import { now } from "@/lib/clock";
import type { Db } from "@/lib/db/types";
import { displayPhone } from "@/lib/phone";
import type { Property } from "@/lib/properties/service";
import { formatClock } from "@/lib/time";
import { minutesOnSite } from "./checks";
import { loadContext } from "./context";
import { getJobForTradie } from "./store";
import type { Job } from "./types";

/**
 * "COULD NOT GET IN": CALL FIRST (DECISIONS.md, 2026-12-04).
 *
 * Owners forget to update a lockbox code, above all owners with many places. Before the call-out is charged for
 * "could not get in", the tradie rings someone who can let them in, from a button in the app:
 *
 *   1. the property's on-site contact (a manager, cleaner or key holder), when the owner named one;
 *   2. whoever reported the job from the property (a cleaner, co-host or guest), when it was not the owner;
 *   3. the owner.
 *
 * Each tap of a call button is written to the job's history ("Tried calling Sarah at 10:42"), which the owner, our
 * team and the dispute screen all see. "I could not get in" is only taken once the tradie has been on site
 * NO_ACCESS_WAIT_MINUTES and has tapped at least one call button. With nobody to call it is the wait alone.
 * The app sends no text here: the tradie's own phone makes the call.
 */

export const NO_ACCESS_WAIT_MINUTES = 10;

export type CallTarget = "contact" | "reporter" | "owner";

export type Callable = { to: CallTarget; name: string; phone: string; role: string };

/** Everyone the tradie can ring from the "could not get in" box, in the order to try them. Each phone once. */
export function whoToCall(
  property: Pick<Property, "siteContactName" | "siteContactPhone">,
  owner: { name: string; phone: string | null },
  job: Pick<Job, "reporterName" | "reporterPhone" | "reportedBy">,
): Callable[] {
  const out: Callable[] = [];
  const add = (entry: Callable) => {
    if (entry.phone && !out.some((existing) => existing.phone === entry.phone)) out.push(entry);
  };
  if (property.siteContactPhone) add({ to: "contact", name: property.siteContactName || "On-site contact", phone: property.siteContactPhone, role: "On-site contact" });
  // The number is already on the tradie's job page under "Reported by".
  if (job.reporterPhone && job.reportedBy !== "owner") {
    add({ to: "reporter", name: job.reporterName ?? "Who reported it", phone: job.reporterPhone, role: job.reportedBy === "guest" ? "Guest who reported it" : "Reported it" });
  }
  if (owner.phone) add({ to: "owner", name: owner.name, phone: owner.phone, role: "Owner" });
  return out;
}

export type CallTried = { at: Date; to: CallTarget; name: string };

/** Every call the tradie on this job tapped, oldest first. */
export async function callsTried(db: Db, jobId: string): Promise<CallTried[]> {
  const rows = await db.query<{ at: Date; detail: Record<string, unknown> }>(
    "select at, detail from public.audit_log where entity = 'job' and entity_id = $1 and action = 'job.call_tried' order by at, id",
    [jobId],
  );
  return rows.map((row) => ({
    at: new Date(row.at),
    to: (["contact", "reporter", "owner"].includes(String(row.detail.to)) ? row.detail.to : "owner") as CallTarget,
    name: typeof row.detail.name === "string" ? row.detail.name : "",
  }));
}

/** The tradie tapped a call button. Recorded once a minute per person, so a double tap is one line. */
export async function recordCallTried(db: Db, jobId: string, tradieId: string, to: CallTarget): Promise<{ ok: true } | { ok: false; message: string }> {
  const job = await getJobForTradie(db, tradieId, jobId);
  if (!job) return { ok: false, message: "That job is not one of yours." };
  if (!["accepted", "on_site", "awaiting_approval"].includes(job.status)) return { ok: false, message: "This job is no longer under way." };
  const context = await loadContext(db, job);
  const target = whoToCall(context.property, context.owner, job).find((entry) => entry.to === to);
  if (!target) return { ok: false, message: "There is no number for them." };
  const at = now();
  await audit(db, {
    actor: `tradie:${tradieId}`, action: "job.call_tried", entity: "job", entityId: jobId,
    detail: { to, name: target.name, phone: displayPhone(target.phone) },
    dedupeKey: `call_tried:${jobId}:${to}:${Math.floor(at.getTime() / 60_000)}`,
  });
  return { ok: true };
}

/**
 * Whether "I could not get in" can be taken yet, and if not, what to do in plain words. Null: it can.
 * `calls` is what this tradie tapped on this job; `callable` is who there was to call.
 */
export function noAccessBlock(input: { arrivedAt: Date | null; at: Date; calls: number; callable: number; timeZone: string }): string | null {
  const waited = input.arrivedAt ? minutesOnSite(input.arrivedAt, input.at) : 0;
  const needCall = input.callable > 0 && input.calls === 0;
  if (waited < NO_ACCESS_WAIT_MINUTES) {
    const until = input.arrivedAt ? formatClock(new Date(input.arrivedAt.getTime() + NO_ACCESS_WAIT_MINUTES * 60_000), input.timeZone) : null;
    return `${needCall ? "Call them with a button above, then w" : "W"}ait until ${until ?? `${NO_ACCESS_WAIT_MINUTES} minutes after you arrived`}. Codes are often fixed in a few minutes.`;
  }
  if (needCall) return "Call them with a button above first, so the owner can see you tried.";
  return null;
}
