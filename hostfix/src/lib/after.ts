import "server-only";
import { chargeJob } from "@/lib/billing/settle";
import { cancelDueHolds } from "@/lib/billing/card-holds";
import type { Db } from "@/lib/db/types";
import { runTick, type TickReport } from "@/lib/dispatch/tick";
import { getFileStore } from "@/lib/files/store";
import { flushOutbox, type FlushDeps } from "@/lib/notify/outbox";
import { raiseException } from "@/lib/ops/exceptions";
import { reportFailure, type FailureArea } from "@/lib/ops/failures";
import { paymentsFor } from "@/lib/payments";
import { geocoder } from "@/lib/maps/geocode";

/**
 * What happens straight after someone presses a button: the texts and emails
 * that the change queued are sent, and a job that was just finished is
 * charged. If either fails here, the timer picks it up within a minute.
 *
 * Also the one place the timer itself is started from, so the live site, the
 * demo and the "skip ahead" button all run exactly the same steps.
 */

export const gatewayFor = (db: Db) => (country: "NZ" | "AU") => paymentsFor(db, country);

/** The invites one person sends another (src/lib/clients/own-clients.ts). */
const INVITE_TEMPLATES = new Set(["own_tradie_invite", "client_invite"]);

/**
 * A message that failed for good also emails Joe straight away (DECISIONS.md, 2026-12-15), because the queue's own
 * email goes through the same outbox and may be failing too. Texts failing because texting is not switched on yet
 * are expected until ClickSend is live, so they are left out.
 */
async function reportGiveUp(db: Db, message: { channel: string; template: string; recipient: string; error: string; jobId: string | null }): Promise<void> {
  if (message.channel === "sms" && /Texts are not set up/.test(message.error)) return;
  if (message.channel === "push") return;
  const kind = message.channel === "sms" ? "A text" : "An email";
  await reportFailure({
    area: message.template === "sign_in_code" ? "Sign-in" : "Emails and texts",
    what: `${kind} could not be sent (${message.template.replace(/_/g, " ")})`,
    effect: `${kind} to ${message.recipient} was tried 3 times and did not go. It is also in the Admin queue.`,
    error: message.error,
    details: message.jobId ? [{ label: "Job", value: message.jobId }] : [],
    key: `gave_up:${message.channel}:${message.template}`,
  }, { db });
}

/** A message that fails for good goes in front of the dispatcher. */
const flushDeps: FlushDeps = {
  onGiveUp: async (inner, message) => {
    // An invite that could not be sent is one a person can send themselves: the alert carries its words, which name
    // who invited whom and hold the link (DECISIONS.md, 2026-12-01, fifth entry). Never for other messages: a
    // sign-in code must not travel in an alert.
    let words = "";
    if (INVITE_TEMPLATES.has(message.template)) {
      const rows = await inner.query<{ body: string | null }>("select body from public.notifications where id = $1::uuid", [message.id]);
      if (rows[0]?.body) words = ` It said: "${rows[0].body}" Send that to them yourself.`;
    }
    await reportGiveUp(inner, message);
    await raiseException(inner, {
      kind: "message_failed", jobId: message.jobId,
      summary: `A ${message.channel === "sms" ? "text" : "email"} to ${message.recipient} did not send (${message.template.replace(/_/g, " ")}): ${message.error}${words}`,
      dedupeKey: `message_failed:${message.id}`,
    });
  },
};

/** Sends anything waiting in the outbox. */
export async function sendQueued(db: Db): Promise<void> {
  try {
    await flushOutbox(db, flushDeps);
  } catch (error) {
    await reportFailure({ area: "Emails and texts", what: "Sending queued emails and texts failed", effect: "Emails and texts the app just made are stuck. The timer tries again within a minute.", error }, { db });
  }
}

/** Charges a job that has just been finished, then sends the texts about it. */
export async function settleNow(db: Db, jobId: string): Promise<void> {
  try {
    await chargeJob(db, gatewayFor(db), jobId);
  } catch (error) {
    await reportFailure({ area: "Payments", what: "Charging a finished job failed", effect: "The owner was not charged when the job was finished. The timer tries again within a minute.", error, details: [{ label: "Job", value: jobId }] }, { db });
  }
  await sendQueued(db);
}

/**
 * After a cancel (DECISIONS.md, 2026-11-23): the hold on the owner's card is let go at once, or, cancelled after the
 * tradie arrived, the call-out is taken from it. If either fails here, the timer does it within a minute.
 */
export async function settleCancel(db: Db, jobId: string): Promise<void> {
  try {
    await cancelDueHolds(db, gatewayFor(db), jobId);
    await chargeJob(db, gatewayFor(db), jobId);
  } catch (error) {
    await reportFailure({ area: "Payments", what: "Settling a cancelled job failed", effect: "The hold on the owner's card (or the call-out) was not sorted when the job was cancelled. The timer tries again within a minute.", error, details: [{ label: "Job", value: jobId }] }, { db });
  }
  await sendQueued(db);
}

const MONEY_STEPS = /card|hold|charge|credit|debit|payout|refund|fee/;
const JOB_STEPS = /offer|waiting|emergency|later|not_taken|guest|risk|window|check|callout|quote/;
function timerArea(step: string): FailureArea {
  if (MONEY_STEPS.test(step)) return "Payments";
  if (JOB_STEPS.test(step)) return "Bookings and jobs";
  if (step === "messages") return "Emails and texts";
  return "The timer";
}

/** One turn of the timer: moves on offers, chases, credits, charges, pays and sends. */
export async function runTimer(db: Db): Promise<TickReport> {
  const files = getFileStore();
  return runTick(db, {
    gatewayFor: gatewayFor(db),
    flush: flushDeps,
    removeFiles: files ? (keys) => files.remove(keys) : undefined,
    geocoder: geocoder(),
    onStepFailed: async (name, error) => {
      await reportFailure({
        area: timerArea(name),
        what: `The timer step "${name.replace(/_/g, " ")}" failed`,
        effect: "The timer runs every minute and does this step each time. Until it is fixed, this part of the app is not moving on by itself.",
        error,
        key: `tick:${name}`,
      }, { db });
    },
  });
}
