import "server-only";
import { brand } from "@config/brand";
import { HOUR, now } from "@/lib/clock";
import type { Db } from "@/lib/db/types";
import { escapeHtml, sendAlert } from "@/lib/notify/alerts";

/**
 * FAILURE ALERTS (DECISIONS.md, 2026-12-15).
 *
 * When a key step breaks, Joe gets an email straight away, in plain words: what broke, what it means for people,
 * and the technical reason to forward on. Written after the website's tradie sign-up form failed for a week and
 * nobody knew.
 *
 * Different from the dispatcher's queue (src/lib/ops/exceptions.ts): the queue is for business problems a person
 * sorts out (nobody took a job, a card declined). This is for the app itself going wrong. It is sent straight
 * through Resend, never through the outbox, because the outbox may be the thing that is broken.
 *
 * The same failure emails at most once an hour (public.failure_alerts). If the database is the thing that is down,
 * it still sends, held back per server instead. Nothing here ever throws: reporting a failure must never cause one.
 */

export type FailureArea =
  | "Bookings and jobs"
  | "Payments"
  | "Sign-in"
  | "Owner sign-up and properties"
  | "Tradie app"
  | "Admin"
  | "Emails and texts"
  | "The timer"
  | "Website sign-ups"
  | "Photos and documents"
  | "Address lookup"
  | "The app";

export type Failure = {
  area: FailureArea;
  /** What broke, in plain words: "The timer could not run". */
  what: string;
  /** What it means for people: "Offers are not moving on to the next tradie". */
  effect: string;
  error?: unknown;
  /** Extra facts worth having: the page, the job, the Stripe event. Never a code or a password. */
  details?: { label: string; value: string }[];
  /** Failures with the same key are one problem: one email an hour. Defaults to area + what. */
  key?: string;
};

export type FailureDeps = {
  /** Where to keep the once-an-hour record. Left out: the app's database, if it can be reached. */
  db?: Db | null;
  fetchImpl?: typeof fetch;
};

export type FailureOutcome = "sent" | "held_back" | "not_sent";

const QUIET = HOUR;
/** Held back per server when the database cannot be reached. */
const memory = new Map<string, number>();

export function errorText(error: unknown): string {
  if (error === undefined || error === null) return "";
  const text = error instanceof Error ? `${error.name === "Error" ? "" : `${error.name}: `}${error.message}` : String(error);
  return text.replace(/\s+/g, " ").trim().slice(0, 600);
}

function nzTime(at: Date): string {
  return new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "medium", timeStyle: "short" }).format(at);
}

/** Decides whether this one is emailed, and how many were held back since the last email. */
async function claim(db: Db, key: string, at: Date, error: string): Promise<{ send: boolean; heldBack: number }> {
  return db.tx(async (inner) => {
    await inner.query(
      "insert into public.failure_alerts (key, last_sent_at, held_back, last_error) values ($1, $2::timestamptz, -1, $3) on conflict (key) do nothing",
      [key, new Date(0).toISOString(), error],
    );
    const rows = await inner.query<{ last_sent_at: Date; held_back: number }>(
      "select last_sent_at, held_back from public.failure_alerts where key = $1 for update",
      [key],
    );
    const row = rows[0]!;
    const due = at.getTime() - new Date(row.last_sent_at).getTime() >= QUIET;
    if (due) {
      await inner.query("update public.failure_alerts set last_sent_at = $2::timestamptz, held_back = 0, last_error = $3 where key = $1", [key, at.toISOString(), error]);
      return { send: true, heldBack: Math.max(0, row.held_back) };
    }
    await inner.query("update public.failure_alerts set held_back = held_back + 1, last_error = $2 where key = $1", [key, error]);
    return { send: false, heldBack: 0 };
  });
}

function claimInMemory(key: string, at: Date): boolean {
  const last = memory.get(key);
  if (last !== undefined && at.getTime() - last < QUIET) return false;
  memory.set(key, at.getTime());
  return true;
}

export function failureAlertContent(failure: Failure, at: Date, heldBack: number) {
  const reason = errorText(failure.error);
  const rows = [
    { label: "Part of the app", value: failure.area },
    { label: "What it means", value: failure.effect },
    ...(failure.details ?? []).filter((row) => row.value !== ""),
    { label: "When", value: `${nzTime(at)} (NZ time)` },
    ...(heldBack > 0 ? [{ label: "Also happened", value: `${heldBack} more ${heldBack === 1 ? "time" : "times"} in the hour before this email` }] : []),
    ...(reason ? [{ label: "Technical reason", value: reason }] : []),
  ];
  const subject = `${brand.name} FAILED: ${failure.what}`;
  const footer =
    "Forward this email to Claude in the HostFix project (or a developer) to find the cause. " +
    "You get at most one email an hour for the same problem.";
  const html =
    `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#0b1f33;max-width:560px">` +
    `<h1 style="font-size:20px;margin:0 0 8px">${escapeHtml(failure.what)}</h1>` +
    `<p style="margin:0 0 12px;padding:10px 12px;background:#fde8e8;border:1px solid #d64545;border-radius:8px"><strong>Something in the app failed. Nobody else has been told.</strong></p>` +
    `<table style="border-collapse:collapse" cellpadding="0" cellspacing="0">${rows
      .map(
        (row) =>
          `<tr><td style="padding:6px 16px 6px 0;color:#55657a;vertical-align:top;white-space:nowrap">${escapeHtml(row.label)}</td>` +
          `<td style="padding:6px 0;color:#0b1f33;font-weight:600">${escapeHtml(row.value)}</td></tr>`,
      )
      .join("")}</table>` +
    `<p style="margin:16px 0 0;color:#55657a">${escapeHtml(footer)}</p>` +
    `</div>`;
  const text = [failure.what, "", "Something in the app failed. Nobody else has been told.", "", ...rows.map((row) => `${row.label}: ${row.value}`), "", footer].join("\n");
  const sms = `${brand.name} FAILED: ${failure.what}. ${failure.effect}`.replace(/\s+/g, " ").slice(0, 300);
  return { template: "failure_alert", sms, email: { subject, html, text }, leadId: null };
}

/**
 * Tells Joe a key step failed. Logs it either way. Returns whether an email went, was held back (the same problem
 * was emailed less than an hour ago), or could not be sent (alerts not set up, or Resend refused).
 */
export async function reportFailure(failure: Failure, deps: FailureDeps = {}): Promise<FailureOutcome> {
  const key = (failure.key ?? `${failure.area}:${failure.what}`).slice(0, 300);
  const reason = errorText(failure.error);
  console.error(`[failure] ${failure.area}: ${failure.what}${reason ? `: ${reason}` : ""}`);
  try {
    const at = now();
    let decision: { send: boolean; heldBack: number };
    try {
      const db = deps.db === undefined ? await (await import("@/lib/db")).getDb() : deps.db;
      if (!db) throw new Error("No database given");
      decision = await claim(db, key, at, reason.slice(0, 500));
    } catch {
      decision = { send: claimInMemory(key, at), heldBack: 0 };
    }
    if (!decision.send) return "held_back";
    const outcome = await sendAlert(failureAlertContent(failure, at, decision.heldBack), { store: null, fetchImpl: deps.fetchImpl });
    return outcome.anySent ? "sent" : "not_sent";
  } catch (error) {
    console.error("[failure] the alert itself could not be sent:", errorText(error));
    return "not_sent";
  }
}

/** For tests: forget what was held back on this server. */
export function resetFailureMemory(): void {
  memory.clear();
}
