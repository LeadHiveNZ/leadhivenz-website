import type { Failure, FailureArea } from "./failures";

/**
 * Turns a crash Next.js caught (src/instrumentation.ts) into a failure alert (src/lib/ops/failures.ts): which part
 * of the app it was in and what the person saw. Kept apart from the sending so it can be tested on its own.
 */

/** Not crashes: Next.js uses thrown values for redirects, 404s and pages that cannot be built ahead. */
const CONTROL_FLOW = /^(NEXT_REDIRECT|NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND|DYNAMIC_SERVER_USAGE|BAILOUT_TO_CLIENT_SIDE_RENDERING|HANGING_PROMISE_REJECTION)/;

export function isControlFlow(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const digest = "digest" in error ? String((error as { digest: unknown }).digest) : "";
  const message = error instanceof Error ? error.message : "";
  return CONTROL_FLOW.test(digest) || CONTROL_FLOW.test(message);
}

const AREAS: [RegExp, FailureArea][] = [
  [/^\/api\/stripe/, "Payments"],
  [/^\/api\/cron/, "The timer"],
  [/^\/api\/sms/, "Emails and texts"],
  [/^\/(api\/uploads|files)(\/|$)/, "Photos and documents"],
  [/^\/(sign-in|s)(\/|$)/, "Sign-in"],
  [/^\/(sign-up|start|get|in)(\/|$)/, "Owner sign-up and properties"],
  [/^\/app\/(properties|account)(\/|$)/, "Owner sign-up and properties"],
  [/^\/app\/(billing|membership)(\/|$)/, "Payments"],
  [/^\/tradie\/(pay|payouts)(\/|$)/, "Payments"],
  [/^\/(app|j|o|q)(\/|$)/, "Bookings and jobs"],
  [/^\/tradie\/jobs(\/|$)/, "Bookings and jobs"],
  [/^\/tradie(\/|$)/, "Tradie app"],
  [/^\/admin(\/|$)/, "Admin"],
];

export function areaForPath(path: string): FailureArea {
  const clean = path.split("?")[0] ?? "/";
  return AREAS.find(([pattern]) => pattern.test(clean))?.[1] ?? "The app";
}

export type RequestInfo = { path: string; method: string };
export type RequestContext = { routePath?: string; routeType?: string };

export function requestFailure(error: unknown, request: RequestInfo, context: RequestContext): Failure {
  const path = (request.path.split("?")[0] ?? "/").slice(0, 200);
  const area = areaForPath(path);
  const kind = context.routeType;
  const what =
    kind === "action" ? `A button on ${path} crashed`
    : kind === "render" ? `The page ${path} crashed`
    : `A request to ${path} crashed`;
  const effect =
    kind === "action" ? "Someone pressed a button and saw an error, so what they were doing may not have saved."
    : kind === "render" ? "Someone opened this page and saw an error instead."
    : "Something calling the app got an error back.";
  const digest = typeof error === "object" && error !== null && "digest" in error ? String((error as { digest: unknown }).digest) : "";
  return {
    area,
    what,
    effect,
    error,
    details: [
      { label: "Page", value: `${request.method} ${path}` },
      { label: "Code file", value: context.routePath ?? "" },
      { label: "Error id", value: digest },
    ],
    key: `request:${kind ?? "?"}:${context.routePath ?? path}`,
  };
}
