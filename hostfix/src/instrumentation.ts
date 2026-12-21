import type { Instrumentation } from "next";

/**
 * Any crash on the server (a page, a button, an API call) emails Joe (DECISIONS.md, 2026-12-15). Redirects and
 * "not found" are how Next.js moves people around, not crashes, so they are left out.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { isControlFlow, requestFailure } = await import("@/lib/ops/request-failures");
    if (isControlFlow(error)) return;
    const { reportFailure } = await import("@/lib/ops/failures");
    await reportFailure(requestFailure(error, request, context));
  } catch (failure) {
    console.error("[failure] could not report a crash:", failure instanceof Error ? failure.message : failure);
  }
};
